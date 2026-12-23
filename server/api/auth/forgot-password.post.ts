import { defineEventHandler, readBody } from 'h3'
import { z } from 'zod'
import { createApiResponse } from '@/server/types/api'
import { assertSameOrigin } from '@/server/utils/request'
import { getAuth } from '@/server/utils/auth-instance'
import { toWebHeaders } from '@/server/utils/auth-session'
import { rateLimit } from '@/server/utils/rate-limit'
import { createLocalizedValidationError, translateServer } from '@/server/utils/i18n'

const schema = z.object({
    email: z.string({ error: 'validation.emailRequired' }).email('validation.emailInvalid').min(1, 'validation.emailRequired').max(255, 'validation.emailTooLong'),
}, { error: 'validation.unknownField' }).strict()

export default defineEventHandler(async (event) => {
    try {
        assertSameOrigin(event)
        const body = schema.parse(await readBody(event))
        const email = body.email.trim()
        await rateLimit(event, {
            window: 15 * 60_000,
            max: 5,
            key: `forgot:${email.toLowerCase()}`,
        })
        const auth = getAuth()
        const baseUrl = (process.env.NUXT_BASE_URL || process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '')
        try {
            await auth.api.requestPasswordReset({
                body: {
                    email,
                    redirectTo: `${baseUrl}/reset-password`,
                },
                headers: toWebHeaders(event),
            })
        } catch (error: any) {
            // 统一响应，避免泄露邮箱是否存在/是否已验证/发信失败等细节
            console.error('请求重置密码失败:', error?.body?.message || error?.message || error)
        }
        return createApiResponse(null, 200, translateServer(event, 'errors.AUTH_FORGOT_UNIFORM'))
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
