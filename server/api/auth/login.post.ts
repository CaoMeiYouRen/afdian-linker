import { z } from 'zod'
import { createLocalizedError, createLocalizedValidationError, translateServer } from '@/server/utils/i18n'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { assertSameOrigin } from '@/server/utils/request'
import { createApiResponse } from '@/server/types/api'
import { getAuth } from '@/server/utils/auth-instance'
import { applyBetterAuthHeaders, isUserBanned, toWebHeaders } from '@/server/utils/auth-session'
import { revokeUserSessions } from '@/server/utils/session'
import { rateLimit } from '@/server/utils/rate-limit'

const loginSchema = z.object({
    username: z.string({ error: 'validation.usernameRequired' }).min(1, 'validation.usernameRequired').max(255, 'validation.usernameTooLong'),
    password: z.string({ error: 'validation.passwordRequired' }).min(1, 'validation.passwordRequired').max(255, 'validation.passwordTooLong'),
})

export default defineEventHandler(async (event) => {
    try {
        assertSameOrigin(event)
        const body = loginSchema.parse(await readBody(event))
        await rateLimit(event, {
            window: 15 * 60_000,
            max: 10,
            key: `login:${body.username.trim().toLowerCase()}`,
        })

        const auth = getAuth()
        const { headers, response } = await auth.api.signInUsername({
            body: {
                username: body.username,
                password: body.password,
            },
            headers: toWebHeaders(event),
            returnHeaders: true,
        })

        const dataSource = await getDataSource()
        const userRepo = dataSource.getRepository(User)
        const user = await userRepo.findOneBy({ id: response.user.id })
        if (!user) {
            throw createLocalizedError(event, 401, 'AUTH_INVALID_CREDENTIALS', 'errors.AUTH_INVALID_CREDENTIALS')
        }
        if (isUserBanned(user)) {
            await revokeUserSessions(user.id)
            throw createLocalizedError(event, 403, 'AUTH_ACCOUNT_BANNED', 'errors.AUTH_ACCOUNT_BANNED')
        }
        applyBetterAuthHeaders(event, headers)

        return createApiResponse({
            requirePasswordChange: user.initialPassword,
            requireEmailChange: user.initialEmail,
            requireEmailVerification: !user.emailVerified,
            token: response.token || '',
        }, 200, translateServer(event, 'errors.AUTH_LOGIN_SUCCESS'))
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        if (error?.statusCode && error?.statusCode < 500 && typeof error?.message === 'string' && !error?.body) {
            throw error
        }
        const statusCode = error?.statusCode || error?.status || 401
        const code = error?.body?.code || error?.code || ''
        if (code === 'EMAIL_NOT_VERIFIED') {
            throw createLocalizedError(event, 403, 'AUTH_EMAIL_NOT_VERIFIED', 'errors.AUTH_EMAIL_NOT_VERIFIED')
        }
        if (statusCode === 401 || statusCode === 400 || statusCode === 422) {
            throw createLocalizedError(event, 401, 'AUTH_INVALID_CREDENTIALS', 'errors.AUTH_INVALID_CREDENTIALS')
        }
        throw createLocalizedError(event, 500, 'AUTH_LOGIN_FAILED', 'errors.AUTH_LOGIN_FAILED')
    }
})
