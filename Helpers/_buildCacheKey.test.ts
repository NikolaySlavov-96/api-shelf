import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cacheKeys } from '../constants';

import buildCacheKey from './_buildCacheKey';

const request = { body: {}, params: {}, query: { limit: '4', page: '3', search: 'author', status: '2' } };
const user = { _id: '7', email: 'user@example.invalid' };

void test('catalogue keys retain the query and distinguish a signed-in user from a guest', () => {
    const prefix = `${cacheKeys.ALL_PRODUCTS}4-8-%author%-2-`;
    assert.equal(buildCacheKey(cacheKeys.ALL_PRODUCTS, request), `${prefix}undefined`);
    assert.equal(buildCacheKey(cacheKeys.ALL_PRODUCTS, { ...request, user }), `${prefix}${user._id}`);
});

void test('status reads, additions and removals share a per-user cache key', () => {
    const productId = '9';
    const key = `${cacheKeys.PRODUCT_STATUS_ID}${productId}-${user._id}`;
    for (const routeInput of [{ params: { id: productId } }, { body: { productId } }, { params: { productId } }]) {
        assert.equal(buildCacheKey(cacheKeys.PRODUCT_STATUS_ID, { ...request, ...routeInput, user }), key);
    }
});
