import { getQuery } from 'h3'
import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { VerificationCode } from '@/server/entities/verification-code'
import { createPaginatedResponse } from '@/server/types/pagination'
import { createLocalizedValidationError } from '@/server/utils/i18n'

// 分页参数校验
const verificationCodeQuerySchema = z.object({
    page: z.coerce.number({ error: 'validation.pageInvalid' }).min(1, 'validation.pageInvalid').default(1),
    perPage: z.coerce.number({ error: 'validation.perPageInvalid' }).min(1, 'validation.perPageInvalid').max(100, 'validation.perPageInvalid').default(20),
    sort: z.enum(['createdAt'], { error: 'validation.sortInvalid' }).optional(),
    order: z.enum(['ASC', 'DESC'], { error: 'validation.orderInvalid' }).default('DESC'),
})

export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    try {
        const query = await verificationCodeQuerySchema.parseAsync(getQuery(event))
        const { page, perPage, sort, order } = query

        const dataSource = await getDataSource()
        const repo = dataSource.getRepository(VerificationCode)

        const [list, total] = await repo.findAndCount({
            relations: ['user'],
            order: { [sort || 'createdAt']: order },
            skip: (page - 1) * perPage,
            take: perPage,
        })

        // 统一分页响应结构
        return createPaginatedResponse(
            list,
            {
                currentPage: page,
                perPage,
                totalPages: Math.ceil(total / perPage),
                totalItems: total,
            },
        )
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
