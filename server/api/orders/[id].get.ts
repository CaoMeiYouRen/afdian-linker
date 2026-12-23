import { getDataSource } from '@/server/utils/database'
import { Order } from '@/server/entities/order'
import { createApiResponse } from '@/server/types/api'
import type { Session } from '@/server/utils/session'
import { UserRole } from '@/types/user'
import { createLocalizedError } from '@/server/utils/i18n'

export default defineEventHandler(async (event) => {
    const auth = event.context.auth as Session

    const orderId = getRouterParam(event, 'id')
    if (!orderId) {
        throw createLocalizedError(event, 400, 'ORDER_ID_REQUIRED', 'errors.ORDER_ID_REQUIRED')
    }

    const dataSource = await getDataSource()
    const orderRepository = dataSource.getRepository(Order)

    const whereCondition: any = { id: orderId }
    // 非管理员只能查询自己的订单
    if (auth.role !== UserRole.ADMIN) {
        whereCondition.userId = auth.id
    }

    const order = await orderRepository.findOne({
        where: whereCondition,
        relations: ['plan'],
    })

    if (!order) {
        throw createLocalizedError(event, 404, 'ORDER_NOT_FOUND', 'errors.ORDER_NOT_FOUND')
    }

    return createApiResponse({
        order: {
            id: order.id,
            customOrderId: order.customOrderId,
            status: order.status,
            amount: order.amount,
            currency: order.currency,
            paymentChannel: order.paymentChannel,
            createdAt: order.createdAt,
            updatedAt: order.updatedAt,
            plan: order.plan,
        },
    })
})
