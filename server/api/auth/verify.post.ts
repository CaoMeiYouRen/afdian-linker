import { omit } from 'lodash-es'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { createApiResponse } from '@/server/types/api'
import { requireAuth } from '@/server/utils/auth'
import { createLocalizedError, translateServer } from '@/server/utils/i18n'

/**
 * @deprecated 保留给旧客户端兼容；新代码统一使用 /api/user/info 与 better-auth 会话。
 */
export default defineEventHandler(async (event) => {
    try {
        const auth = await requireAuth(event)
        const dataSource = await getDataSource()
        const user = await dataSource.getRepository(User).findOneBy({ id: auth.id })
        if (!user) {
            throw createLocalizedError(event, 401, 'AUTH_USER_NOT_FOUND', 'errors.AUTH_USER_NOT_FOUND')
        }
        return createApiResponse(omit(user, ['password']), 200, translateServer(event, 'errors.AUTH_LOGIN_SUCCESS'))
    } catch (error: any) {
        if (error?.statusCode) {
            throw error
        }
        throw createLocalizedError(event, 401, 'AUTH_SESSION_EXPIRED', 'errors.AUTH_SESSION_EXPIRED')
    }
})
