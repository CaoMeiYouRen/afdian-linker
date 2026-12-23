import { defineEventHandler } from 'h3'
import { createApiResponse } from '@/server/types/api'
import { cleanupVerificationCodes } from '@/server/utils/verification-codes/cleanup'
import { assertSameOrigin } from '@/server/utils/request'
import { getRequestLocale } from '@/server/utils/i18n'

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    await requireAdmin(event)
    const { count, message } = await cleanupVerificationCodes(getRequestLocale(event))
    return createApiResponse({ count }, 200, message)
})
