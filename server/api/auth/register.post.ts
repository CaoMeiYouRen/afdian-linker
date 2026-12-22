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

const schema = z.object({
    username: z.string().min(1, '用户名不能为空').max(255),
    nickname: z.string().min(1, '昵称不能为空').max(255),
    email: z.string().email('邮箱格式不正确').min(1, '邮箱不能为空').max(255),
    password: z.string().min(MIN_PASSWORD_LENGTH, `密码长度至少为${MIN_PASSWORD_LENGTH}位`).max(255),
})

const SUCCESS_MESSAGE = '注册成功，请查收验证邮件'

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
            return createApiResponse(null, 200, SUCCESS_MESSAGE)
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
                return createApiResponse(null, 200, SUCCESS_MESSAGE)
            }
            throw error
        }
    } catch (error: any) {
        if (error instanceof ZodError || error instanceof z.ZodError) {
            throw createError({
                statusCode: 400,
                message: error.issues.map((e) => e.message).join(', '),
                data: error.issues,
            })
        }
        if (error?.statusCode && error?.statusCode < 500) {
            throw error
        }
        throw createError({ statusCode: 500, message: '注册失败，请稍后重试' })
    }
})
