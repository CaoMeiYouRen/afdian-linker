import { z } from 'zod'
import { Repository } from 'typeorm'
import { Plan } from '@/server/entities/plan'
import type { PaginatedData } from '@/server/types/pagination'

export const planQuerySchema = z.object({
    page: z.coerce.number({ error: 'validation.pageInvalid' }).min(1, 'validation.pageInvalid').default(1),
    perPage: z.coerce.number({ error: 'validation.perPageInvalid' }).min(1, 'validation.perPageInvalid').max(100, 'validation.perPageInvalid').default(20),
    enabled: z.boolean({ error: 'validation.booleanInvalid' }).optional(),
    productType: z.number({ error: 'validation.productTypeInvalid' }).int('validation.productTypeInvalid').optional(),
    sort: z.enum(['createdAt', 'amount', 'showAmount'], { error: 'validation.sortInvalid' }).optional(),
    order: z.enum(['ASC', 'DESC'], { error: 'validation.orderInvalid' }).default('DESC'),
})

export type PlanQueryParams = z.infer<typeof planQuerySchema>

export async function queryPlans(
    repository: Repository<Plan>,
    params: PlanQueryParams,
): Promise<PaginatedData<Plan>> {
    const where: any = {}
    if (typeof params.enabled === 'boolean') {
        where.enabled = params.enabled
    }
    if (typeof params.productType === 'number') {
        where.productType = params.productType
    }

    const [items, total] = await repository.findAndCount({
        where,
        order: {
            [params.sort || 'createdAt']: params.order,
        },
        skip: (params.page - 1) * params.perPage,
        take: params.perPage,
    })

    return {
        items,
        pagination: {
            currentPage: params.page,
            perPage: params.perPage,
            totalPages: Math.ceil(total / params.perPage),
            totalItems: total,
        },
    }
}
