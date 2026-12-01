import { createError } from 'h3'
import { getDataSource } from '@/server/utils/database'
import { Order } from '@/server/entities/order'
import { verifyApiKey } from '@/server/utils/auth'
import { createApiResponse } from '@/server/types/api'
import { toPublicOrder } from '@/server/utils/order'

export default defineEventHandler(async (event) => {
    const apiKey = getHeader(event, 'X-Api-Key') || ''
    if (!await verifyApiKey(apiKey)) {
        throw createError({
            statusCode: 401,
            message: '无效的API Key',
        })
    }

    const orderId = getRouterParam(event, 'id')
    if (!orderId) {
        throw createError({
            statusCode: 400,
            message: '订单ID不能为空',
        })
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
        throw createError({
            statusCode: 404,
            message: '订单不存在',
        })
    }

    // 返回过滤后的订单信息
    return createApiResponse({
        order: toPublicOrder(order),
    })
})
