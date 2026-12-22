import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { AuditLog } from '@/server/entities/audit-log'
import { createPaginatedResponse } from '@/server/types/pagination'
import { requireAdmin } from '@/server/utils/auth'

const querySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    perPage: z.coerce.number().int().min(1).max(100).default(20),
})

export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    const query = querySchema.parse(getQuery(event))
    const dataSource = await getDataSource()
    const repo = dataSource.getRepository(AuditLog)
    const [items, totalItems] = await repo.findAndCount({
        order: { createdAt: 'DESC' },
        skip: (query.page - 1) * query.perPage,
        take: query.perPage,
    })
    return createPaginatedResponse(items, {
        currentPage: query.page,
        perPage: query.perPage,
        totalPages: Math.ceil(totalItems / query.perPage),
        totalItems,
    })
})
