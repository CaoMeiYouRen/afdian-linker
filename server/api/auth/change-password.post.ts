import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { assertSameOrigin } from '@/server/utils/request'
import { createApiResponse } from '@/server/types/api'
import { getAuth } from '@/server/utils/auth-instance'
import { applyBetterAuthHeaders, toWebHeaders } from '@/server/utils/auth-session'
import { requireAuth } from '@/server/utils/auth'
import { MIN_PASSWORD_LENGTH } from '@/server/utils/security'
import { createLocalizedError, createLocalizedValidationError, translateServer } from '@/server/utils/i18n'

const schema = z.object({
    oldPassword: z.string({ error: 'validation.currentPasswordRequired' }).max(255, 'validation.passwordTooLong').optional().default(''),
    newPassword: z.string({ error: 'validation.newPasswordRequired' }).min(MIN_PASSWORD_LENGTH, 'validation.passwordTooShort').max(255, 'validation.passwordTooLong'),
})

export default defineEventHandler(async (event) => {
    try {
        assertSameOrigin(event)
        const body = schema.parse(await readBody(event))
        const auth = await requireAuth(event)
        const userId = auth.id
        const authInstance = getAuth()

        if (!body.oldPassword) {
            throw createLocalizedError(event, 400, 'AUTH_CURRENT_PASSWORD_REQUIRED', 'errors.AUTH_CURRENT_PASSWORD_REQUIRED')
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
                throw createLocalizedError(event, 401, 'AUTH_CURRENT_PASSWORD_INCORRECT', 'errors.AUTH_CURRENT_PASSWORD_INCORRECT')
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
                    throw createLocalizedError(event, 400, 'AUTH_NO_PASSWORD_SET', 'errors.AUTH_NO_PASSWORD_SET')
                }
            } else {
                throw createLocalizedError(event, statusCode, 'AUTH_PASSWORD_CHANGE_FAILED', 'errors.AUTH_PASSWORD_CHANGE_FAILED')
            }
        }

        const dataSource = await getDataSource()
        await dataSource.getRepository(User).update(userId, { initialPassword: false })
        return createApiResponse({ success: true }, 200, translateServer(event, 'errors.AUTH_PASSWORD_CHANGE_SUCCESS'))
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues, { count: MIN_PASSWORD_LENGTH })
        }
        throw error
    }
})
