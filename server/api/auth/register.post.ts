import { defineEventHandler, readBody } from 'h3'
import { z, ZodError } from 'zod'
import * as bcrypt from 'bcrypt'
import { getDataSource } from '@/server/utils/database'
import { User, UserRole } from '@/server/entities/user'
import { assertSameOrigin } from '@/server/utils/request'
import { createApiResponse } from '@/server/types/api'
import { getAuth } from '@/server/utils/auth-instance'
import { applyBetterAuthHeaders, toWebHeaders } from '@/server/utils/auth-session'
import { MIN_PASSWORD_LENGTH } from '@/server/utils/security'
import { rateLimit } from '@/server/utils/rate-limit'
import { createLocalizedError, createLocalizedValidationError, translateServer } from '@/server/utils/i18n'

const schema = z.object({
    username: z.string({ error: 'validation.usernameRequired' }).min(1, 'validation.usernameRequired').max(255, 'validation.usernameTooLong'),
    nickname: z.string({ error: 'validation.nicknameRequired' }).min(1, 'validation.nicknameRequired').max(255, 'validation.nicknameTooLong'),
    email: z.string({ error: 'validation.emailRequired' }).email('validation.emailInvalid').min(1, 'validation.emailRequired').max(255, 'validation.emailTooLong'),
    password: z.string({ error: 'validation.passwordRequired' }).min(MIN_PASSWORD_LENGTH, 'validation.passwordTooShort').max(255, 'validation.passwordTooLong'),
})

export default defineEventHandler(async (event) => {
    try {
        assertSameOrigin(event)
        const body = await readBody(event)
        const { username, nickname, email, password } = schema.parse(body)
        await rateLimit(event, {
            window: 15 * 60_000,
            max: 5,
            key: `register:${email.trim().toLowerCase()}`,
        })

        const auth = getAuth()
        try {
            const { headers, response } = await auth.api.signUpEmail({
                body: {
                    email,
                    password,
                    name: nickname,
                    username,
                    callbackURL: '/',
                },
                headers: toWebHeaders(event),
                returnHeaders: true,
            })
            applyBetterAuthHeaders(event, headers)
            const dataSource = await getDataSource()
            const repo = dataSource.getRepository(User)
            const created = await repo.findOneBy({ id: response.user.id })
            if (created) {
                await repo.update({ id: created.id }, {
                    nickname,
                    initialPassword: false,
                    initialEmail: false,
                    emailVerified: false,
                    role: UserRole.USER,
                })
            }
            return createApiResponse(null, 200, translateServer(event, 'errors.AUTH_REGISTER_SUCCESS'))
        } catch (error: any) {
            const code = error?.body?.code || error?.code || ''
            const isDuplicate = typeof code === 'string' && (
                code.includes('USER_ALREADY_EXISTS')
                || code.includes('USERNAME_IS_ALREADY_TAKEN')
                || code.includes('FAILED_TO_CREATE_USER')
            )
            if (isDuplicate) {
                // 与成功注册保持同样的耗时与响应，避免用户名/邮箱枚举
                await bcrypt.hash(password, 10).catch(() => undefined)
                return createApiResponse(null, 200, translateServer(event, 'errors.AUTH_REGISTER_SUCCESS'))
            }
            throw error
        }
    } catch (error: any) {
        if (error instanceof ZodError || error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues, { count: MIN_PASSWORD_LENGTH })
        }
        if (error?.statusCode && error?.statusCode < 500) {
            throw error
        }
        throw createLocalizedError(event, 500, 'AUTH_REGISTER_FAILED', 'errors.AUTH_REGISTER_FAILED')
    }
})
