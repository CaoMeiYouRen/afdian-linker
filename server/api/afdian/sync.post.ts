import { z } from 'zod'
import { syncAfdianOrders } from '@/server/utils/orders/sync-afdian'
import { assertSameOrigin } from '@/server/utils/request'
import { createLocalizedError, createLocalizedValidationError, getRequestLocale } from '@/server/utils/i18n'
import { recordAuditLog } from '@/server/utils/audit'

const querySchema = z.object({
    page: z.coerce.number({ error: 'validation.pageInvalid' }).min(1, 'validation.pageInvalid').default(1),
    per_page: z.coerce.number({ error: 'validation.perPageInvalid' }).min(1, 'validation.perPageInvalid').max(100, 'validation.perPageInvalid').default(50),
})

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const actor = await requireAdmin(event)
    try {
        const body = querySchema.parse(await readBody(event))
        // 传递分页参数
        const result = await syncAfdianOrders(body, getRequestLocale(event))
        await recordAuditLog(event, {
            action: 'order.sync',
            actorId: actor.id,
            metadata: { page: body.page, per_page: body.per_page, count: (result as any)?.data?.count ?? 0 },
        })
        return result
    } catch (error: any) {
        console.error('同步失败:', error)
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }

        throw createLocalizedError(event, 500, 'ORDER_SYNC_FAILED', 'errors.ORDER_SYNC_FAILED')
    }
})
