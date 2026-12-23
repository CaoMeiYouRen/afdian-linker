import { z } from 'zod'
import { syncAfdianOrders } from '@/server/utils/orders/sync-afdian'
import { expirePendingOrders } from '@/server/utils/orders/expire'
import { cleanupVerificationCodes } from '@/server/utils/verification-codes/cleanup'
import { isCronAuthorized } from '@/server/utils/auth'
import { createLocalizedError, createLocalizedValidationError, getRequestLocale } from '@/server/utils/i18n'

export default defineEventHandler(async (event) => {
    if (!isCronAuthorized(event)) {
        throw createLocalizedError(event, 401, 'CRON_UNAUTHORIZED', 'errors.CRON_UNAUTHORIZED')
    }
    try {
        const locale = getRequestLocale(event)
        const promises = await Promise.allSettled([
            cleanupVerificationCodes(locale),
            expirePendingOrders(locale),
            syncAfdianOrders({ page: 1, per_page: 100 }, locale),
        ])
        const [cleanupResult, expireResult, syncResult] = promises
        const result = {
            cleanup: cleanupResult,
            expire: expireResult,
            sync: syncResult,
        }
        return result
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
