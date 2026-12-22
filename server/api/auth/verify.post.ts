import { omit } from 'lodash-es'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { createApiResponse } from '@/server/types/api'
import { requireAuth } from '@/server/utils/auth'

/**
 * @deprecated 保留给旧客户端兼容；新代码统一使用 /api/user/info 与 better-auth 会话。
 */
export default defineEventHandler(async (event) => {
    try {
        const auth = await requireAuth(event)
        const dataSource = await getDataSource()
        const user = await dataSource.getRepository(User).findOneBy({ id: auth.id })
        if (!user) {
            throw createError({ statusCode: 401, message: '用户不存在' })
        }
        return createApiResponse(omit(user, ['password']), 200, '登录成功')
    } catch (error: any) {
        throw createError({
            statusCode: error?.statusCode || 401,
            message: error?.statusCode ? error.message : '登录已过期',
        })
    }
})
