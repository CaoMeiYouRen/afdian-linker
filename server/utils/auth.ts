import type { H3Event } from 'h3'
import { getBetterAuthSession, isUserBanned, toSessionUser, type AuthSessionUser } from './auth-session'
import { safeCompare } from './security'
import { UserRole } from '@/types/user'

export async function requireAuth(event: H3Event): Promise<AuthSessionUser> {
    const cached = event.context.auth as AuthSessionUser | undefined
    if (cached?.id) {
        if (isUserBanned(cached)) {
            throw createError({
                statusCode: 403,
                message: '账号已被封禁',
            })
        }
        return cached
    }
    const result = await getBetterAuthSession(event)
    if (!result?.user) {
        throw createError({
            statusCode: 401,
            message: '请先登录',
        })
    }
    if (isUserBanned(result.user)) {
        throw createError({
            statusCode: 403,
            message: '账号已被封禁',
        })
    }
    const auth = toSessionUser(result.user)
    event.context.auth = auth
    return auth
}

export async function requireAdmin(event: H3Event): Promise<AuthSessionUser> {
    const auth = await requireAuth(event)
    if (auth.role !== UserRole.ADMIN) {
        throw createError({
            statusCode: 403,
            message: '需要管理员权限',
        })
    }
    return auth
}

/**
 * 验证 API Key 是否有效（恒定时间比较，避免提前返回泄露密钥前缀）。
 */
export async function verifyApiKey(apiKey: string | null): Promise<boolean> {
    if (!apiKey) {
        return false
    }
    const config = useRuntimeConfig()
    const validKeys = (config.apiKeys || '').split(',').map((key) => key.trim()).filter(Boolean)
    if (validKeys.length === 0) {
        return false
    }
    let matched = false
    for (const key of validKeys) {
        if (safeCompare(key, apiKey)) {
            matched = true
        }
    }
    return matched
}

export function isCronAuthorized(event: H3Event): boolean {
    const authHeader = event.headers?.get?.('authorization') || ''
    const secret = process.env.CRON_SECRET || ''
    if (!secret) {
        return false
    }
    return safeCompare(`Bearer ${secret}`, authHeader)
}
