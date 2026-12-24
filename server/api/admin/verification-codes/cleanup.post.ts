import { defineEventHandler } from 'h3'
import { createApiResponse } from '@/server/types/api'
import { cleanupVerificationCodes } from '@/server/utils/verification-codes/cleanup'
import { assertSameOrigin } from '@/server/utils/request'
import { getRequestLocale } from '@/server/utils/i18n'
import { recordAuditLog } from '@/server/utils/audit'

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const actor = await requireAdmin(event)
    const { count, message } = await cleanupVerificationCodes(getRequestLocale(event))
    await recordAuditLog(event, {
        action: 'verification_code.cleanup',
        actorId: actor.id,
        metadata: { count },
    })
    return createApiResponse({ count }, 200, message)
})
