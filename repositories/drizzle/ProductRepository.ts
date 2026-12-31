import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';

import { type TDb } from '../../db';
import { products, productStatuses } from '../../db/schema';
import {
    type TProductCreateInput,
    type TProductListQuery,
    type TProductListResult,
    type TProductRecord,
    type TProductRepository,
    type TProductWithRelations,
} from '../types';

import { buildActiveStatusFilter, buildProductSearch, mapProductRelations, productRelations } from './queryUtils';

export class ProductRepository implements TProductRepository {
    constructor(
        private readonly dbRead: TDb,
        private readonly dbWrite: TDb,
    ) {}

    async findAndCount(query: TProductListQuery): Promise<TProductListResult> {
        const productsByStatus =
            query.statusId && query.userId
                ? this.dbRead
                      .select({ id: productStatuses.productId })
                      .from(productStatuses)
                      .where(buildActiveStatusFilter(query.userId, query.statusId))
                : undefined;
        const where = and(
            buildProductSearch(this.dbRead, query),
            productsByStatus !== undefined ? inArray(products.id, productsByStatus) : undefined,
        );

        const totalRows = await this.dbRead.select({ value: count() }).from(products).where(where);
        const total = Number(totalRows[0]?.value ?? 0);

        const productRows = await this.dbRead.query.products.findMany({
            where,
            orderBy: [asc(products.id)],
            offset: query.offset,
            limit: query.limit,
            with: {
                ...productRelations,
                productStatuses: query.userId
                    ? {
                          where: buildActiveStatusFilter(query.userId),
                          columns: { statusId: true },
                      }
                    : undefined,
            },
        });

        const rows: TProductWithRelations[] = productRows.map(({ productStatuses: statuses, ...product }) => ({
            ...mapProductRelations(product),
            userStatusId: statuses?.[0]?.statusId ?? null,
        }));

        return { count: total, rows };
    }

    async findById(id: number): Promise<TProductWithRelations | null> {
        const row = await this.dbRead.query.products.findFirst({
            where: eq(products.id, id),
            with: productRelations,
        });

        if (!row) {
            return null;
        }

        return {
            ...mapProductRelations(row),
            userStatusId: null,
        };
    }

    async findByTitleCaseInsensitive(title: string): Promise<TProductRecord | null> {
        const [row] = await this.dbRead
            .select()
            .from(products)
            .where(sql`lower(${products.productTitle}) = lower(${title})`)
            .limit(1);
        return row ?? null;
    }

    async create(input: TProductCreateInput): Promise<TProductRecord> {
        const [row] = await this.dbWrite
            .insert(products)
            .values({
                productTitle: input.productTitle,
                genre: input.genre ?? null,
                orientation: input.orientation,
                pages: input.pages ?? null,
                publishedYear: input.publishedYear ?? null,
                description: input.description ?? null,
                ...(input.authorsSeparator ? { authorsSeparator: input.authorsSeparator } : {}),
            })
            .returning();
        return row;
    }
}
