import { createApiResponse } from '@/server/types/api'
import { expirePendingOrders } from '@/server/utils/orders/expire'
import { assertSameOrigin } from '@/server/utils/request'
import { getRequestLocale } from '@/server/utils/i18n'
import { recordAuditLog } from '@/server/utils/audit'

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const actor = await requireAdmin(event)
    const { count, message } = await expirePendingOrders(getRequestLocale(event))
    await recordAuditLog(event, {
        action: 'order.expire',
        actorId: actor.id,
        metadata: { count },
    })
    return createApiResponse({ count }, 200, message)
})
