import crypto from 'node:crypto'
import { deleteCookie, type H3Event } from 'h3'
import { getAuth } from './auth-instance'

// 兼容旧 Cookie 名称，便于升级后清理历史 JWT Cookie
export const SESSION_KEY = 'auth_session'

export interface Session {
    id: string
    role: string
    iat?: number
    exp?: number
}

function signBetterAuthCookieValue(value: string, secret: string): string {
    const signature = crypto.createHmac('sha256', secret).update(value).digest('base64')
    return encodeURIComponent(`${value}.${signature}`)
}

function serializeCookie(name: string, value: string, attributes: Record<string, any>): string {
    let cookie = `${name}=${value}`
    if (typeof attributes.maxAge === 'number' && attributes.maxAge >= 0) {
        cookie += `; Max-Age=${Math.floor(attributes.maxAge)}`
    }
    if (attributes.domain) {
        cookie += `; Domain=${attributes.domain}`
    }
    if (attributes.path) {
        cookie += `; Path=${attributes.path}`
    }
    if (attributes.httpOnly) {
        cookie += '; HttpOnly'
    }
    if (attributes.secure) {
        cookie += '; Secure'
    }
    if (attributes.sameSite) {
        const sameSite = String(attributes.sameSite)
        cookie += `; SameSite=${sameSite.charAt(0).toUpperCase()}${sameSite.slice(1)}`
    }
    return cookie
}

function appendSetCookieHeader(event: H3Event, cookie: string) {
    const existing = event.node?.res?.getHeader?.('set-cookie')
    let previous: string[] = []
    if (Array.isArray(existing)) {
        previous = existing
    } else if (existing) {
        previous = [String(existing)]
    }
    event.node?.res?.setHeader?.('set-cookie', [...previous, cookie])
}

/**
 * 通过 better-auth 创建服务端会话并写入签名 Cookie。
 * 用于 Auth0/OAuth 自定义回调等已在校验阶段完成外部身份验证的登录入口。
 */
export async function setAuthSession(event: H3Event, session: { id: string, role?: string }) {
    const auth = getAuth()
    const context = await auth.$context
    const created = await context.internalAdapter.createSession(session.id)
    const cookieConfig = context.authCookies.sessionToken
    const signedValue = signBetterAuthCookieValue(created.token, context.secret)
    const cookie = serializeCookie(cookieConfig.name, signedValue, cookieConfig.attributes || {})
    appendSetCookieHeader(event, cookie)
    return created.token
}


/**
 * 将外部登录身份（Auth0/OAuth）同步到 better-auth account 表；已有绑定则跳过。
 */
export async function linkExternalAuthAccount(userId: string, providerId: string, accountId: string) {
    try {
        const auth = getAuth()
        const context = await auth.$context
        const existing = await context.internalAdapter.findAccountByKey({ providerId, accountId })
        if (existing) {
            return
        }
        await context.internalAdapter.linkAccount({
            userId,
            providerId,
            accountId,
        })
    } catch (error) {
        console.warn('同步外部账号到 better-auth account 失败:', error)
    }
}

export async function revokeUserSessions(userId: string) {
    const auth = getAuth()
    const context = await auth.$context
    await context.internalAdapter.deleteUserSessions(userId)
}

export async function clearAuthSession(event: H3Event) {
    deleteCookie(event, SESSION_KEY, { httpOnly: true, sameSite: 'strict' })
    try {
        const auth = getAuth()
        const context = await auth.$context
        const cookieConfig = context.authCookies.sessionToken
        const expired = serializeCookie(cookieConfig.name, '', {
            ...cookieConfig.attributes,
            maxAge: 0,
        })
        appendSetCookieHeader(event, expired)
    } catch {
        // 配置缺失时仍清理当前请求上的 Cookie，避免错误阻断登出响应
    }
}
