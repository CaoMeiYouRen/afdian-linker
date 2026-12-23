import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { AuditLog } from '@/server/entities/audit-log'
import { createPaginatedResponse } from '@/server/types/pagination'
import { requireAdmin } from '@/server/utils/auth'
import { createLocalizedValidationError } from '@/server/utils/i18n'

const querySchema = z.object({
    page: z.coerce.number({ error: 'validation.pageInvalid' }).int('validation.pageInvalid').min(1, 'validation.pageInvalid').default(1),
    perPage: z.coerce.number({ error: 'validation.perPageInvalid' }).int('validation.perPageInvalid').min(1, 'validation.perPageInvalid').max(100, 'validation.perPageInvalid').default(20),
})

export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    let query: z.infer<typeof querySchema>
    try {
        query = querySchema.parse(getQuery(event))
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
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
