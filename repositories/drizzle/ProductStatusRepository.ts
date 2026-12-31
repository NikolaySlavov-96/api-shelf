import { and, asc, count, eq, inArray, type SQL } from 'drizzle-orm';

import { type TDb } from '../../db';
import { products, productStatuses, productStatusHistory, users } from '../../db/schema';
import {
    type TProductStatusByEmailQuery,
    type TProductStatusByEmailResult,
    type TProductStatusByEmailRow,
    type TProductStatusCreateInput,
    type TProductStatusListQuery,
    type TProductStatusListResult,
    type TProductStatusRecord,
    type TProductStatusRepository,
    type TProductStatusWithRelations,
    type TStatusCountRow,
    type TStatusHistoryRow,
} from '../types';

import { buildActiveStatusFilter, buildProductSearch, mapProductRelations, productRelations } from './queryUtils';

const statusUserColumns = { id: true, email: true, isVerify: true } satisfies Record<string, true>;

export class ProductStatusRepository implements TProductStatusRepository {
    constructor(
        private readonly dbRead: TDb,
        private readonly dbWrite: TDb,
    ) {}

    private async getStatusPage(where: SQL, { offset, limit }: Pick<TProductStatusListQuery, 'limit' | 'offset'>) {
        const [total] = await this.dbRead.select({ value: count() }).from(productStatuses).where(where);
        return {
            count: Number(total?.value ?? 0),
            page: { where, orderBy: [asc(productStatuses.id)], offset, limit },
        };
    }

    async findAndCount(query: TProductStatusListQuery): Promise<TProductStatusListResult> {
        const search = buildProductSearch(this.dbRead, query);
        const matchingProducts = search
            ? this.dbRead.select({ id: products.id }).from(products).where(search)
            : undefined;
        const where = and(
            buildActiveStatusFilter(query.userId, query.statusId),
            matchingProducts !== undefined ? inArray(productStatuses.productId, matchingProducts) : undefined,
        );
        const { count: total, page } = await this.getStatusPage(where, query);
        const statusRows = await this.dbRead.query.productStatuses.findMany({
            ...page,
            with: {
                product: { with: productRelations },
                user: { columns: statusUserColumns },
                state: { columns: { stateName: true } },
            },
        });

        const rows: TProductStatusWithRelations[] = statusRows.map((row) => ({
            id: row.id,
            statusId: row.statusId,
            isDelete: row.isDelete,
            product: mapProductRelations(row.product),
            user: row.user,
            state: { stateName: row.state?.stateName ?? null },
        }));

        return { count: total, rows };
    }

    async findOneActive(productId: number, userId: number): Promise<TProductStatusRecord | null> {
        const [row] = await this.dbRead
            .select()
            .from(productStatuses)
            .where(and(eq(productStatuses.productId, productId), buildActiveStatusFilter(userId)))
            .limit(1);
        return row ?? null;
    }

    async findStatusCounts(userId: number): Promise<TStatusCountRow[]> {
        const rows = await this.dbRead
            .select({
                statusId: productStatuses.statusId,
                count: count(productStatuses.statusId),
            })
            .from(productStatuses)
            .where(buildActiveStatusFilter(userId))
            .groupBy(productStatuses.statusId);

        return rows.map((row) => ({ statusId: Number(row.statusId), count: Number(row.count) }));
    }

    async addStatusHistory(userId: number, productId: number, statusId: number): Promise<void> {
        await this.dbWrite.insert(productStatusHistory).values({ userId, productId, statusId });
    }

    async findHistoryForProducts(userId: number, productIds: number[]): Promise<Map<number, TStatusHistoryRow[]>> {
        const map = new Map<number, TStatusHistoryRow[]>();
        if (productIds.length === 0) {
            return map;
        }

        const rows = await this.dbRead
            .select({
                productId: productStatusHistory.productId,
                statusId: productStatusHistory.statusId,
                createdAt: productStatusHistory.createdAt,
            })
            .from(productStatusHistory)
            .where(and(eq(productStatusHistory.userId, userId), inArray(productStatusHistory.productId, productIds)))
            .orderBy(asc(productStatusHistory.createdAt));

        for (const row of rows) {
            const productId = Number(row.productId);
            const list = map.get(productId) ?? [];
            list.push({ statusId: Number(row.statusId), createdAt: row.createdAt });
            map.set(productId, list);
        }

        return map;
    }

    async findHistoryForProduct(userId: number, productId: number): Promise<TStatusHistoryRow[]> {
        const history = await this.findHistoryForProducts(userId, [productId]);
        return history.get(productId) ?? [];
    }

    async create(input: TProductStatusCreateInput): Promise<TProductStatusRecord> {
        const [row] = await this.dbWrite.insert(productStatuses).values(input).returning();
        return row;
    }

    async updateStatusId(id: number, statusId: number): Promise<TProductStatusRecord | null> {
        const [row] = await this.dbWrite
            .update(productStatuses)
            .set({ statusId, updatedAt: new Date() })
            .where(eq(productStatuses.id, id))
            .returning();
        return row ?? null;
    }

    async markDeleted(id: number): Promise<TProductStatusRecord | null> {
        const [row] = await this.dbWrite
            .update(productStatuses)
            .set({ isDelete: true, updatedAt: new Date() })
            .where(eq(productStatuses.id, id))
            .returning();
        return row ?? null;
    }

    async findByUserEmail(query: TProductStatusByEmailQuery): Promise<TProductStatusByEmailResult> {
        const [userRow] = await this.dbRead
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, query.email))
            .limit(1);
        if (!userRow) {
            return { count: 0, rows: [] };
        }

        const where = buildActiveStatusFilter(userRow.id);
        const { count: total, page } = await this.getStatusPage(where, query);
        const statusRows = await this.dbRead.query.productStatuses.findMany({
            ...page,
            with: {
                user: { columns: statusUserColumns, with: { profile: { columns: { year: true } } } },
                product: { with: productRelations },
            },
        });

        const rows: TProductStatusByEmailRow[] = statusRows.map((row) => ({
            id: row.id,
            statusId: row.statusId,
            productId: row.productId,
            user: row.user,
            product: mapProductRelations(row.product),
        }));

        return { count: total, rows };
    }
}
