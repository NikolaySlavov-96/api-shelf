import { and, type DBQueryConfig, eq, ilike, inArray, like, or, type SQL } from 'drizzle-orm';

import { queryOperators } from '../../constants';
import { type TDb } from '../../db';
import { authors, productAuthors, products, productStatuses } from '../../db/schema';
import {
    type TAuthorRecord,
    type TFileRecord,
    type TProductListQuery,
    type TProductRecord,
    type TProductWithAuthorsAndFiles,
} from '../types';

export const productRelations = {
    productAuthors: { with: { author: true } },
    productFiles: { with: { file: true } },
} satisfies DBQueryConfig['with'];

type TProductRowWithLinks = TProductRecord & {
    productAuthors: { author: TAuthorRecord }[];
    productFiles: { file: TFileRecord }[];
};

export const mapProductRelations = (row: TProductRowWithLinks): TProductWithAuthorsAndFiles => {
    const { productAuthors: authorLinks, productFiles: fileLinks, ...product } = row;
    return {
        ...product,
        authors: authorLinks.map(({ author }) => author),
        files: fileLinks.map(({ file }) => file),
    };
};

export const buildActiveStatusFilter = (userId: number, statusId?: number | null): SQL =>
    and(
        eq(productStatuses.userId, userId),
        eq(productStatuses.isDelete, false),
        statusId ? eq(productStatuses.statusId, statusId) : undefined,
    );

export const buildProductSearch = (db: TDb, { filterOperator, searchContent }: TProductListQuery): SQL | undefined => {
    if (!searchContent) {
        return undefined;
    }

    const operator = filterOperator === queryOperators.ILIKE ? ilike : like;
    const productsByAuthor = db
        .select({ id: productAuthors.productId })
        .from(productAuthors)
        .innerJoin(authors, eq(authors.id, productAuthors.authorId))
        .where(operator(authors.name, searchContent));

    return or(
        operator(products.productTitle, searchContent),
        operator(products.genre, searchContent),
        inArray(products.id, productsByAuthor),
    );
};
