import { getDataSource } from '@/server/utils/database'
import { Order } from '@/server/entities/order'
import { verifyApiKey } from '@/server/utils/auth'
import { createApiResponse } from '@/server/types/api'
import { toPublicOrder } from '@/server/utils/order'
import { createLocalizedError } from '@/server/utils/i18n'

export default defineEventHandler(async (event) => {
    const apiKey = getHeader(event, 'X-Api-Key') || ''
    if (!await verifyApiKey(apiKey)) {
        throw createLocalizedError(event, 401, 'PUBLIC_INVALID_API_KEY', 'errors.PUBLIC_INVALID_API_KEY')
    }

    const orderId = getRouterParam(event, 'id')
    if (!orderId) {
        throw createLocalizedError(event, 400, 'ORDER_ID_REQUIRED', 'errors.ORDER_ID_REQUIRED')
    }

    const dataSource = await getDataSource()
    const orderRepository = dataSource.getRepository(Order)

    const order = await orderRepository.findOne({
        where: [
            { id: orderId },
            { customOrderId: orderId },
        ],
    })

    if (!order) {
        throw createLocalizedError(event, 404, 'ORDER_NOT_FOUND', 'errors.ORDER_NOT_FOUND')
    }

    // 返回过滤后的订单信息
    return createApiResponse({
        order: toPublicOrder(order),
    })
})
