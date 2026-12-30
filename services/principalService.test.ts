import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import { EUserRole } from '../constants';

import { authProvider } from './auth';
import { derivePrincipal, type PrincipalInfo, principalRoom } from './principalService';

const CLIENT_ID = 'anonymous_client';
const SOCKET_ID = 'example_socket';
const TOKEN = 'test-token';
const USER_ID = 7;

const loadSocketConfig = async () => {
    // Redis parses the port on import, even when the test never opens a connection.
    const environment = process.env;
    try {
        process.env = { ...environment, REDIS_PORT: '' };
        return await import('../config');
    } finally {
        process.env = environment;
    }
};

const connectSocket = async (context: TestContext, token: string, userId: number | null) => {
    const { redisClient } = await loadSocketConfig();
    const { socketEvents } = await import('../Events');
    const { repositories } = await import('../repositories');
    context.mock.method(redisClient, 'get', () => Promise.resolve(String(USER_ID)));
    const createSession = context.mock.method(repositories.session, 'create', () => Promise.resolve());
    const connectedAt = new Date(0);
    context.mock.timers.enable({ apis: ['Date'], now: connectedAt });
    const socketData: { principalInfo?: PrincipalInfo } = {};
    const socket = {
        data: socketData,
        handshake: { auth: { clientId: CLIENT_ID, token } },
        id: SOCKET_ID,
        join: context.mock.fn(),
        on: context.mock.fn(),
    };
    const listen = context.mock.fn<(event: string, connect: (client: typeof socket) => Promise<void>) => void>();
    socketEvents({ on: listen });
    const [event, connect] = listen.mock.calls[0].arguments;
    assert.equal(event, 'connection');
    await connect(socket);
    assert.equal(createSession.mock.callCount(), 1);
    assert.deepEqual(createSession.mock.calls[0].arguments, [
        { connectId: SOCKET_ID, connectedAt: connectedAt.toISOString(), userId },
    ]);
    assert.ok(socketData.principalInfo);
    assert.deepEqual(socket.join.mock.calls[0].arguments, [principalRoom(socketData.principalInfo.principal)]);
    return socketData.principalInfo;
};

for (const claimId of [String(USER_ID), USER_ID]) {
    void test(`one verification registers a socket with a ${typeof claimId} user ID`, async (context) => {
        const identity = {
            _id: claimId,
            email: 'user@example.invalid',
            exp: 123,
            isVerify: true,
            role: EUserRole.USER,
        };
        const verify = context.mock.method(authProvider, 'verifyAccessToken', () => Promise.resolve(identity));
        const principal = await connectSocket(context, TOKEN, USER_ID);
        assert.equal(verify.mock.callCount(), 1);
        assert.deepEqual(verify.mock.calls[0].arguments, [TOKEN]);
        assert.deepEqual(principal, {
            email: identity.email,
            isAnonymous: false,
            principal: `user:${USER_ID}`,
            role: identity.role,
            tokenExp: identity.exp,
            userId: USER_ID,
        });
        assert.equal(principalRoom(principal.principal), `principal:user:${USER_ID}`);
    });
}

void test('unverified tokens can only join as a guest with a valid client identifier', async (context) => {
    const verify = context.mock.method(authProvider, 'verifyAccessToken', () => Promise.resolve({ error: 'invalid' }));
    const guest = await connectSocket(context, TOKEN, null);
    assert.equal(verify.mock.callCount(), 1);
    assert.deepEqual(guest, {
        email: null,
        isAnonymous: true,
        principal: `anon:${CLIENT_ID}`,
        role: null,
        tokenExp: null,
        userId: null,
    });
    assert.equal(await derivePrincipal({ auth: { clientId: 'short', token: TOKEN } }), null);
});

void test('a guest without a token skips token verification', async (context) => {
    const verify = context.mock.method(authProvider, 'verifyAccessToken');
    const guest = await connectSocket(context, '', null);
    assert.equal(guest?.isAnonymous, true);
    assert.equal(verify.mock.callCount(), 0);
});
