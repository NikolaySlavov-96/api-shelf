import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseAllowedOrigins } from './_cors';

void test('explicit origins take precedence and ignore empty entries and surrounding spaces', () => {
    const env = { CORS_ORIGIN: ' https://a.invalid, ,https://b.invalid,', WEB_URI: 'https://other.invalid' };
    assert.deepEqual(parseAllowedOrigins(env), ['https://a.invalid', 'https://b.invalid']);
});

void test('the web URI is used only when the explicit origin list is absent', () => {
    const env = { WEB_URI: 'https://web.invalid' };
    assert.deepEqual(parseAllowedOrigins(env), [env.WEB_URI]);
    assert.deepEqual(parseAllowedOrigins({ ...env, CORS_ORIGIN: '' }), []);
    assert.deepEqual(parseAllowedOrigins({}), []);
});
