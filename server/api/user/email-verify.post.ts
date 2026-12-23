import { defineEventHandler } from 'h3'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { createApiResponse } from '@/server/types/api'
import { requireAuth } from '@/server/utils/auth'
import { assertSameOrigin } from '@/server/utils/request'
import { getAuth } from '@/server/utils/auth-instance'
import { toWebHeaders } from '@/server/utils/auth-session'
import { createLocalizedError, translateServer } from '@/server/utils/i18n'

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const auth = await requireAuth(event)
    const dataSource = await getDataSource()
    const user = await dataSource.getRepository(User).findOneBy({ id: auth.id })
    if (!user) {
        throw createLocalizedError(event, 404, 'AUTH_USER_NOT_FOUND', 'errors.AUTH_USER_NOT_FOUND')
    }
    try {
        await getAuth().api.sendVerificationEmail({
            body: {
                email: user.email,
                callbackURL: '/',
            },
            headers: toWebHeaders(event),
        })
    } catch (error: any) {
        const code = error?.body?.code || error?.code || ''
        if (code === 'EMAIL_MISMATCH') {
            throw createLocalizedError(event, 400, 'AUTH_SESSION_EMAIL_CHANGED', 'errors.AUTH_SESSION_EMAIL_CHANGED')
        }
        throw createLocalizedError(event, 400, 'AUTH_VERIFICATION_SEND_FAILED', 'errors.AUTH_VERIFICATION_SEND_FAILED')
    }
    return createApiResponse(null, 200, translateServer(event, 'errors.AUTH_VERIFICATION_EMAIL_SENT'))
})
