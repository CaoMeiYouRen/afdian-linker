import { defineEventHandler, readBody } from 'h3'
import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { assertSameOrigin } from '@/server/utils/request'
import { createApiResponse } from '@/server/types/api'
import { getAuth } from '@/server/utils/auth-instance'
import { MIN_PASSWORD_LENGTH } from '@/server/utils/security'
import { createLocalizedError, createLocalizedValidationError, translateServer } from '@/server/utils/i18n'

const schema = z.object({
    token: z.string({ error: 'validation.tokenInvalid' }).min(1, 'validation.tokenInvalid').max(4096, 'validation.tokenTooLong'),
    password: z.string({ error: 'validation.passwordRequired' }).min(MIN_PASSWORD_LENGTH, 'validation.passwordTooShort').max(255, 'validation.passwordTooLong'),
}, { error: 'validation.unknownField' }).strict()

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
            throw createLocalizedError(event, statusCode, 'AUTH_RESET_LINK_INVALID', 'errors.AUTH_RESET_LINK_INVALID')
        }
        if (userId) {
            const dataSource = await getDataSource()
            await dataSource.getRepository(User).update(userId, { initialPassword: false })
        }
        return createApiResponse(null, 200, translateServer(event, 'errors.AUTH_RESET_SUCCESS'))
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues, { count: MIN_PASSWORD_LENGTH })
        }
        throw error
    }
})
