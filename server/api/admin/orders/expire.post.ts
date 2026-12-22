import { createApiResponse } from '@/server/types/api'
import { expirePendingOrders } from '@/server/utils/orders/expire'
import { assertSameOrigin } from '@/server/utils/request'

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    await requireAdmin(event)
    const { count, message } = await expirePendingOrders()
    return createApiResponse({ count }, 200, message)
})
