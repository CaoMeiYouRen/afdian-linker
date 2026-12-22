import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { assertSameOrigin } from '@/server/utils/request'
import { createApiResponse } from '@/server/types/api'
import { getAuth } from '@/server/utils/auth-instance'
import { applyBetterAuthHeaders, isUserBanned, toWebHeaders } from '@/server/utils/auth-session'
import { revokeUserSessions } from '@/server/utils/session'
import { rateLimit } from '@/server/utils/rate-limit'

const loginSchema = z.object({
    username: z.string().min(1).max(255),
    password: z.string().min(1).max(255),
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
            throw createError({ statusCode: 401, message: '用户名或密码错误' })
        }
        if (isUserBanned(user)) {
            await revokeUserSessions(user.id)
            throw createError({ statusCode: 403, message: '账号已被封禁' })
        }
        applyBetterAuthHeaders(event, headers)

        return createApiResponse({
            requirePasswordChange: user.initialPassword,
            requireEmailChange: user.initialEmail,
            requireEmailVerification: !user.emailVerified,
            token: response.token || '',
        }, 200, '登录成功')
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            throw createError({
                statusCode: 400,
                message: error.issues.map((e) => e.message).join(', '),
                data: error.issues,
            })
        }
        if (error?.statusCode && error?.statusCode < 500 && typeof error?.message === 'string' && !error?.body) {
            throw error
        }
        const statusCode = error?.statusCode || error?.status || 401
        const code = error?.body?.code || error?.code || ''
        if (code === 'EMAIL_NOT_VERIFIED') {
            throw createError({
                statusCode: 403,
                message: '邮箱尚未验证，验证邮件已重新发送，请查收后再登录',
            })
        }
        if (statusCode === 401 || statusCode === 400 || statusCode === 422) {
            throw createError({
                statusCode: 401,
                message: '用户名或密码错误',
            })
        }
        throw createError({
            statusCode: 500,
            message: '登录失败，请稍后重试',
        })
    }
})
