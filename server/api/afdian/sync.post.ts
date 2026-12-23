import { z } from 'zod'
import { syncAfdianOrders } from '@/server/utils/orders/sync-afdian'
import { assertSameOrigin } from '@/server/utils/request'
import { createLocalizedError, createLocalizedValidationError, getRequestLocale } from '@/server/utils/i18n'

const querySchema = z.object({
    page: z.coerce.number({ error: 'validation.pageInvalid' }).min(1, 'validation.pageInvalid').default(1),
    per_page: z.coerce.number({ error: 'validation.perPageInvalid' }).min(1, 'validation.perPageInvalid').max(100, 'validation.perPageInvalid').default(50),
})

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    await requireAdmin(event)
    try {
        const body = querySchema.parse(await readBody(event))
        // 传递分页参数
        const result = await syncAfdianOrders(body, getRequestLocale(event))
        return result
    } catch (error: any) {
        console.error('同步失败:', error)
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }

        throw createLocalizedError(event, 500, 'ORDER_SYNC_FAILED', 'errors.ORDER_SYNC_FAILED')
    }
})
