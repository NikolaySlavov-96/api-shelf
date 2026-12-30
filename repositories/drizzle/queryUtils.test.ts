import { drizzle } from 'drizzle-orm/node-postgres';
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import pg from 'pg';

import { EBookOrientation, queryOperators } from '../../constants';
import * as schema from '../../db/schema';

import { ProductRepository } from './ProductRepository';
import { ProductStatusRepository } from './ProductStatusRepository';
import { mapProductRelations } from './queryUtils';

const captureQueries = (context: TestContext) => {
    const pool = new pg.Pool();
    const queries: { text: string; params: unknown[] }[] = [];
    context.mock.method(pool, 'query', ({ text }: pg.QueryConfig, params: unknown[]) => {
        queries.push({ text, params });
        return Promise.resolve({ rows: [] });
    });
    return { db: drizzle(pool, { schema }), queries };
};

const searchQuery = {
    filterOperator: queryOperators.ILIKE,
    limit: 6,
    offset: 12,
    searchContent: '%author%',
    statusId: 3,
    userId: 7,
};

void test('catalogue and shelf counts and pages match title, genre or author before pagination', async (context) => {
    const { db, queries } = captureQueries(context);
    await new ProductRepository(db, db).findAndCount(searchQuery);
    await new ProductStatusRepository(db, db).findAndCount(searchQuery);

    assert.equal(queries.length, 4);
    for (const { text, params } of queries) {
        assert.match(text, /"productTitle" ilike/);
        assert.match(text, /"genre" ilike/);
        assert.match(text, /"author"\."name" ilike/);
        assert.doesNotMatch(text, /"productStatuses"\."(productTitle|genre)"/);
        assert.equal(params.filter((parameter) => parameter === searchQuery.searchContent).length, 3);
    }

    const [, , count, page] = queries;
    const { limit, offset, searchContent, statusId, userId } = searchQuery;
    assert.deepEqual(count.params, [userId, false, statusId, searchContent, searchContent, searchContent]);
    const pageParams = [...count.params, limit, offset];
    assert.deepEqual(page.params.slice(-pageParams.length), pageParams);
    assert.match(page.text, /order by "productStatuses"\."id" asc/);
});

void test('unfiltered shelf queries still restrict results to active entries for the owner', async (context) => {
    const { db, queries } = captureQueries(context);
    await new ProductStatusRepository(db, db).findAndCount({ ...searchQuery, searchContent: '', statusId: null });
    const [count] = queries;
    assert.deepEqual(count.params, [searchQuery.userId, false]);
});

void test('product mapping keeps orientation and link order without leaking relation rows', () => {
    const timestamps = { createdAt: new Date(0), updatedAt: new Date(0) };
    const product = {
        ...timestamps,
        authorsSeparator: ',',
        description: null,
        genre: null,
        id: 1,
        isVerify: false,
        orientation: EBookOrientation.SPINE,
        pages: null,
        productTitle: null,
        publishedYear: null,
    };
    const authors = [2, 1].map((id) => ({ ...timestamps, genre: null, id, isVerify: false, name: null }));
    const file = { ...timestamps, extension: null, id: 1, realFileName: null, src: null, uniqueName: null };
    const mapped = mapProductRelations({
        ...product,
        productAuthors: authors.map((author) => ({ author })),
        productFiles: [{ file }],
    });
    assert.deepEqual(mapped, { ...product, authors, files: [file] });
});
