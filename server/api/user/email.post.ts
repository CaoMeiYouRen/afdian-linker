import { defineEventHandler, readBody } from 'h3'
import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { getAuth } from '@/server/utils/auth-instance'
import { assertSameOrigin } from '@/server/utils/request'
import { createApiResponse } from '@/server/types/api'
import { createLocalizedError, createLocalizedValidationError, translateServer } from '@/server/utils/i18n'
import { toWebHeaders } from '@/server/utils/auth-session'
import type { Session } from '@/server/utils/session'

const schema = z.object({
    email: z.string({ error: 'validation.emailRequired' }).email('validation.emailInvalid').min(1, 'validation.emailRequired').max(255, 'validation.emailTooLong'),
}, { error: 'validation.unknownField' }).strict()

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const auth = event.context.auth as Session
    if (!auth) {
        throw createLocalizedError(event, 401, 'AUTH_NEED_LOGIN', 'errors.AUTH_NEED_LOGIN')
    }
    try {
        const body = schema.parse(await readBody(event))
        const email = body?.email?.trim()

        const dataSource = await getDataSource()
        const repo = dataSource.getRepository(User)
        // 检查邮箱是否已被占用
        const exist = await repo.findOneBy({ email })
        if (exist && exist.id !== auth.id) {
            throw createLocalizedError(event, 400, 'AUTH_EMAIL_OCCUPIED', 'errors.AUTH_EMAIL_OCCUPIED')
        }

        const user = await repo.findOneBy({ id: auth.id })
        if (!user) {
            throw createLocalizedError(event, 404, 'AUTH_USER_NOT_FOUND', 'errors.AUTH_USER_NOT_FOUND')
        }

        await repo.update({ id: auth.id }, { email, emailVerified: false })

        // 使用 better-auth 发送验证邮件；不等待发信，避免响应时间差异被用于枚举
        const authInstance = getAuth()
        void authInstance.api.sendVerificationEmail({
            body: { email, callbackURL: '/' },
            headers: toWebHeaders(event),
        }).catch((error) => {
            console.error('发送邮箱验证邮件失败:', error?.body?.message || error?.message || error)
        })

        return createApiResponse(null, 200, translateServer(event, 'errors.AUTH_EMAIL_UPDATE_SUCCESS'))
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
