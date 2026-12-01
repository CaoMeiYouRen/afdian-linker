import type { H3Event } from 'h3'
import jwt from 'jsonwebtoken'
import { getCacheStore } from './cache'

export const SESSION_KEY = 'auth_session'

// 略大于 JWT 最长有效期（24h），保证吊销标记覆盖所有旧 token
const SESSION_REVOKE_TTL = 1000 * 60 * 60 * 25

export interface Session {
    id: string
    role: string
    iat?: number
    exp?: number
}

/**
 * 吊销某用户的全部已签发会话。
 * 使用秒级时间戳；同一秒内新签发的 token 不会被误伤。
 */
export async function revokeUserSessions(userId: string) {
    const revokedAt = Math.floor(Date.now() / 1000) * 1000
    await getCacheStore().set(`session_revoked_at:${userId}`, revokedAt, SESSION_REVOKE_TTL)
}

export async function isSessionRevoked(session: Session): Promise<boolean> {
    if (!session.iat) {
        return false
    }
    const revokedAt = await getCacheStore().get<number>(`session_revoked_at:${session.id}`)
    return typeof revokedAt === 'number' && session.iat * 1000 < revokedAt
}

export function setAuthSession(event: H3Event, session: Session) {
    const token = sign(session)
    setCookie(event, SESSION_KEY, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 86400, // 1 day
    })
    return token
}

export function getAuthSession(event: H3Event): Session | null {
    const token = getCookie(event, SESSION_KEY)
    if (!token) {
        return null
    }
    try {
        return verify(token)
    } catch {
        // 无效或过期的 token 视为未登录
        return null
    }
}

export async function clearAuthSession(event: H3Event) {
    deleteCookie(event, SESSION_KEY)
}

function sign(data: any) {
    const token = jwt.sign(
        data,
        useRuntimeConfig().jwtSecret,
        { expiresIn: 86400 }, // 1 day
    )
    return token
}

function verify(token: string) {
    const decoded = jwt.verify(token, useRuntimeConfig().jwtSecret) as Session
    return decoded
}
