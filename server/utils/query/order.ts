import { z } from 'zod'
import { Repository } from 'typeorm'
import { Order } from '@/server/entities/order'
import type { PaginatedData } from '@/server/types/pagination'

export const orderQuerySchema = z.object({
    page: z.coerce.number({ error: 'validation.pageInvalid' }).min(1, 'validation.pageInvalid').default(1),
    perPage: z.coerce.number({ error: 'validation.perPageInvalid' }).min(1, 'validation.perPageInvalid').max(100, 'validation.perPageInvalid').default(20),
    status: z.enum(['PENDING', 'PAID', 'FAILED', 'EXPIRED'], { error: 'validation.statusInvalid' }).optional(),
    paymentChannel: z.string({ error: 'validation.channelInvalid' }).optional(),
    startDate: z.coerce.date({ error: 'validation.dateInvalid' }).optional(),
    endDate: z.coerce.date({ error: 'validation.dateInvalid' }).optional(),
    sort: z.enum(['createdAt', 'updatedAt', 'amount'], { error: 'validation.sortInvalid' }).optional(),
    order: z.enum(['ASC', 'DESC'], { error: 'validation.orderInvalid' }).default('DESC'),
    userId: z.string().optional(),
})

export type OrderQueryParams = z.infer<typeof orderQuerySchema>

export async function queryOrders(repository: Repository<Order>, params: OrderQueryParams, relations?: string[]): Promise<PaginatedData<Order>> {
    const where: any = {}

    if (params.status) {
        where.status = params.status
    }

    if (params.paymentChannel) {
        where.paymentChannel = params.paymentChannel
    }

    if (params.startDate || params.endDate) {
        where.createdAt = {}
        if (params.startDate) {
            where.createdAt.gte = params.startDate
        }
        if (params.endDate) {
            where.createdAt.lte = params.endDate
        }
    }

    if (params.userId) {
        where.userId = params.userId
    }

    const [orders, total] = await repository.findAndCount({
        where,
        order: {
            [params.sort || 'createdAt']: params.order,
        },
        skip: (params.page - 1) * params.perPage,
        take: params.perPage,
        relations, // 查询 user 关联
    })

    return {
        items: orders,
        pagination: {
            currentPage: params.page,
            perPage: params.perPage,
            totalPages: Math.ceil(total / params.perPage),
            totalItems: total,
        },
    }
}
