import express from 'express';
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import { EUserRole, MESSAGES, RESPONSE_STATUS_CODE } from '../../constants';
import { type Request } from '../../Types/expressType';
import updateMessage from '../../util/_updateMessage';

import { requireVerified } from './_isAuthenticated';

const user = { _id: '7', email: 'user@example.invalid', isVerify: true, role: EUserRole.SUPPORT };

const authorise = (context: TestContext, identity: Request['user'], role?: EUserRole) => {
    const req: Request = Object.create(express.request, { user: { value: identity } });
    const response: express.Response = Object.create(express.response);
    const status = context.mock.method(response, 'status', () => response);
    const json = context.mock.method(response, 'json', () => response);
    const next = context.mock.fn();
    requireVerified(role)(req, response, next);
    return {
        body: json.mock.calls[0]?.arguments[0],
        code: status.mock.calls[0]?.arguments[0],
        continued: next.mock.callCount(),
    };
};

void test('verification takes precedence over role checks', (context) => {
    const result = authorise(context, { ...user, isVerify: false }, EUserRole.ADMIN);
    assert.deepEqual(result, {
        body: updateMessage(MESSAGES.ACCOUNT_IS_NOT_VERIFY).user,
        code: RESPONSE_STATUS_CODE.FORBIDDEN,
        continued: 0,
    });
});

void test('verified support accounts cannot perform admin operations', (context) => {
    const result = authorise(context, user, EUserRole.ADMIN);
    assert.deepEqual(result, {
        body: updateMessage(MESSAGES.PERMISSION).user,
        code: RESPONSE_STATUS_CODE.FORBIDDEN,
        continued: 0,
    });
});

void test('a verified account can perform an operation for its own role', (context) => {
    assert.equal(authorise(context, user, EUserRole.SUPPORT).continued, 1);
});

void test('a verified user can change a rating or shelf without a privileged role', (context) => {
    assert.equal(authorise(context, { ...user, role: EUserRole.USER }).continued, 1);
});
