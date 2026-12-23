import { omit } from 'lodash-es'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { createApiResponse } from '@/server/types/api'
import { createLocalizedError, translateServer } from '@/server/utils/i18n'
import type { Session } from '@/server/utils/session'

export default defineEventHandler(async (event) => {
    try {
        const auth = event.context.auth as Session
        if (!auth) {
            return { statusCode: 401, message: translateServer(event, 'errors.AUTH_NEED_LOGIN'), data: { code: 'AUTH_NEED_LOGIN' } }
        }
        const dataSource = await getDataSource()
        const userRepo = dataSource.getRepository(User)
        const user = await userRepo.findOneBy({ id: auth.id })

        if (!user) {
            throw createLocalizedError(event, 401, 'AUTH_USER_NOT_FOUND', 'errors.AUTH_USER_NOT_FOUND')
        }

        return createApiResponse(omit(user, ['password']), 200, translateServer(event, 'errors.AUTH_LOGIN_SUCCESS'))
    } catch (error) {
        console.error(error)
        throw createLocalizedError(event, 401, 'AUTH_SESSION_EXPIRED', 'errors.AUTH_SESSION_EXPIRED')
    }
})
