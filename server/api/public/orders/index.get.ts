import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { Order } from '@/server/entities/order'
import { verifyApiKey } from '@/server/utils/auth'
import { createApiResponse } from '@/server/types/api'
import { orderQuerySchema, queryOrders } from '@/server/utils/query/order'
import { toPublicOrder } from '@/server/utils/order'
import { createLocalizedError, createLocalizedValidationError } from '@/server/utils/i18n'

export default defineEventHandler(async (event) => {
    const apiKey = getHeader(event, 'X-Api-Key') || ''
    if (!await verifyApiKey(apiKey)) {
        throw createLocalizedError(event, 401, 'PUBLIC_INVALID_API_KEY', 'errors.PUBLIC_INVALID_API_KEY')
    }

    try {
        const query = await orderQuerySchema.parseAsync(getQuery(event))
        const dataSource = await getDataSource()
        const orderRepository = dataSource.getRepository(Order)

        const result = await queryOrders(orderRepository, query)
        return createApiResponse({
            items: result.items.map(toPublicOrder),
            pagination: result.pagination,
        })
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
