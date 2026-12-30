import { type EUserRole } from '../constants';
import { createLogger } from '../Helpers/_logger';

import { authProvider, type TVerifyResult } from './auth';

const log = createLogger('principalService');

export type Principal = string;

export interface PrincipalInfo {
    principal: Principal;
    userId: number | null;
    role: EUserRole | null;
    email: string | null;
    tokenExp: number | null;
    isAnonymous: boolean;
}

const PRINCIPAL_ROOM_PREFIX = 'principal:';

export const principalRoom = (p: Principal): string => `${PRINCIPAL_ROOM_PREFIX}${p}`;

const isValidClientId = (value: unknown): value is string => {
    return typeof value === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(value);
};

type THandshake = { auth?: { token?: unknown; clientId?: unknown } };

export const derivePrincipal = async (handshake: THandshake): Promise<PrincipalInfo | null> => {
    const { token, clientId } = handshake?.auth ?? {};

    if (typeof token === 'string' && token.length > 0) {
        let result: TVerifyResult;
        try {
            result = await authProvider.verifyAccessToken(token);
        } catch (error) {
            log.error('Socket authentication failed', error);
            return null;
        }

        if (result && '_id' in result) {
            return {
                principal: `user:${result._id}`,
                userId: Number(result._id),
                role: result.role,
                email: result.email,
                tokenExp: typeof result.exp === 'number' ? result.exp : null,
                isAnonymous: false,
            };
        }
    }

    if (isValidClientId(clientId)) {
        return {
            principal: `anon:${clientId}`,
            userId: null,
            role: null,
            email: null,
            tokenExp: null,
            isAnonymous: true,
        };
    }

    return null;
};

export const isTokenExpired = (tokenExp: number | null): boolean => {
    if (tokenExp === null) return false;
    return Math.floor(Date.now() / 1000) >= tokenExp;
};
