import { defineEventHandler, readBody } from 'h3'
import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { assertSameOrigin } from '@/server/utils/request'
import { createApiResponse } from '@/server/types/api'
import { getAuth } from '@/server/utils/auth-instance'
import { MIN_PASSWORD_LENGTH } from '@/server/utils/security'

const schema = z.object({
    token: z.string().min(1, '无效的重置链接').max(4096, '重置链接过长'),
    password: z.string().min(MIN_PASSWORD_LENGTH, `密码长度至少为${MIN_PASSWORD_LENGTH}位`).max(255, '密码长度不能超过255个字符'),
}).strict()

export default defineEventHandler(async (event) => {
    try {
        assertSameOrigin(event)
        const body = schema.parse(await readBody(event))
        const { token, password } = body
        const auth = getAuth()
        const context = await auth.$context
        const verification = await context.internalAdapter.findVerificationValue(`reset-password:${token}`)
        const userId = verification?.value
        try {
            await auth.api.resetPassword({
                body: {
                    token,
                    newPassword: password,
                },
            })
        } catch (error: any) {
            const statusCode = error?.statusCode || 400
            throw createError({
                statusCode,
                message: error?.body?.message || '重置链接已失效或无效',
            })
        }
        if (userId) {
            const dataSource = await getDataSource()
            await dataSource.getRepository(User).update(userId, { initialPassword: false })
        }
        return createApiResponse(null, 200, '密码重置成功')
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
