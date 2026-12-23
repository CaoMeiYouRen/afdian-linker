import { deleteCookie } from 'h3'
import { createApiResponse } from '@/server/types/api'
import { assertSameOrigin } from '@/server/utils/request'
import { getAuth } from '@/server/utils/auth-instance'
import { applyBetterAuthHeaders, toWebHeaders } from '@/server/utils/auth-session'
import { SESSION_KEY } from '@/server/utils/session'
import { translateServer } from '@/server/utils/i18n'

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    try {
        const auth = getAuth()
        const { headers } = await auth.api.signOut({
            headers: toWebHeaders(event),
            returnHeaders: true,
        })
        applyBetterAuthHeaders(event, headers)
    } catch (error) {
        // 会话已失效时仍需清理 Cookie，保证登出幂等
        console.warn('登出时吊销会话失败:', error)
    }
    deleteCookie(event, SESSION_KEY, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
    })
    return createApiResponse({
        success: true,
    }, 200, translateServer(event, 'errors.AUTH_LOGOUT_SUCCESS'))
})
