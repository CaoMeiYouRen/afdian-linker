import { defineEventHandler } from 'h3'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { createApiResponse } from '@/server/types/api'
import { requireAuth } from '@/server/utils/auth'
import { assertSameOrigin } from '@/server/utils/request'
import { getAuth } from '@/server/utils/auth-instance'
import { toWebHeaders } from '@/server/utils/auth-session'

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const auth = await requireAuth(event)
    const dataSource = await getDataSource()
    const user = await dataSource.getRepository(User).findOneBy({ id: auth.id })
    if (!user) {
        throw createError({ statusCode: 404, message: '用户不存在' })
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
            throw createError({ statusCode: 400, message: '当前会话邮箱已变更，请重新登录后再发送验证邮件' })
        }
        throw createError({ statusCode: 400, message: error?.body?.message || '验证邮件发送失败' })
    }
    return createApiResponse(null, 200, '验证邮件已发送，请查收')
})
