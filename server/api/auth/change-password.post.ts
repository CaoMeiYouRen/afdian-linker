import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { assertSameOrigin } from '@/server/utils/request'
import { createApiResponse } from '@/server/types/api'
import { getAuth } from '@/server/utils/auth-instance'
import { applyBetterAuthHeaders, toWebHeaders } from '@/server/utils/auth-session'
import { requireAuth } from '@/server/utils/auth'
import { MIN_PASSWORD_LENGTH } from '@/server/utils/security'

const schema = z.object({
    oldPassword: z.string().max(255).optional().default(''),
    newPassword: z.string().min(MIN_PASSWORD_LENGTH, `密码长度至少为${MIN_PASSWORD_LENGTH}位`).max(255),
})

export default defineEventHandler(async (event) => {
    try {
        assertSameOrigin(event)
        const body = schema.parse(await readBody(event))
        const auth = await requireAuth(event)
        const userId = auth.id
        const authInstance = getAuth()

        if (!body.oldPassword) {
            throw createError({ statusCode: 400, message: '请输入当前密码' })
        }
        try {
            const { headers } = await authInstance.api.changePassword({
                body: {
                    currentPassword: body.oldPassword,
                    newPassword: body.newPassword,
                    revokeOtherSessions: true,
                },
                headers: toWebHeaders(event),
                returnHeaders: true,
            })
            applyBetterAuthHeaders(event, headers)
        } catch (error: any) {
            const code = error?.body?.code || error?.code || ''
            const statusCode = error?.statusCode || 400
            if (code === 'INVALID_PASSWORD') {
                throw createError({ statusCode: 401, message: '当前密码不正确' })
            }
            if (code === 'CREDENTIAL_ACCOUNT_NOT_FOUND') {
                // 第三方登录创建的账号尚无 credential account，允许当前会话直接设置密码
                const dataSource = await getDataSource()
                const user = await dataSource.getRepository(User).findOneBy({ id: userId })
                if (user?.initialPassword) {
                    const { headers } = await authInstance.api.setPassword({
                        body: { newPassword: body.newPassword },
                        headers: toWebHeaders(event),
                        returnHeaders: true,
                    })
                    applyBetterAuthHeaders(event, headers)
                } else {
                    throw createError({ statusCode: 400, message: '当前账号未设置密码' })
                }
            } else {
                throw createError({ statusCode, message: error?.body?.message || '密码修改失败' })
            }
        }

        const dataSource = await getDataSource()
        await dataSource.getRepository(User).update(userId, { initialPassword: false })
        return createApiResponse({ success: true }, 200, '密码修改成功')
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            throw createError({
                statusCode: 400,
                message: error.issues.map((e) => e.message).join(', '),
                data: error.issues,
            })
        }
        throw error
    }
})
