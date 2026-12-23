import type { H3Event } from 'h3'
import { getBetterAuthSession, isUserBanned, toSessionUser, type AuthSessionUser } from './auth-session'
import { safeCompare } from './security'
import { createLocalizedError } from './i18n'
import { UserRole } from '@/types/user'

export async function requireAuth(event: H3Event): Promise<AuthSessionUser> {
    const cached = event.context.auth as AuthSessionUser | undefined
    if (cached?.id) {
        if (isUserBanned(cached)) {
            throw createLocalizedError(event, 403, 'AUTH_ACCOUNT_BANNED', 'errors.AUTH_ACCOUNT_BANNED')
        }
        return cached
    }
    const result = await getBetterAuthSession(event)
    if (!result?.user) {
        throw createLocalizedError(event, 401, 'AUTH_NEED_LOGIN', 'errors.AUTH_NEED_LOGIN')
    }
    if (isUserBanned(result.user)) {
        throw createLocalizedError(event, 403, 'AUTH_ACCOUNT_BANNED', 'errors.AUTH_ACCOUNT_BANNED')
    }
    const auth = toSessionUser(result.user)
    event.context.auth = auth
    return auth
}

export async function requireAdmin(event: H3Event): Promise<AuthSessionUser> {
    const auth = await requireAuth(event)
    if (auth.role !== UserRole.ADMIN) {
        throw createLocalizedError(event, 403, 'AUTH_FORBIDDEN_ADMIN', 'errors.AUTH_FORBIDDEN_ADMIN')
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
