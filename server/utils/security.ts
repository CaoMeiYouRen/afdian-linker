import { createHash, timingSafeEqual } from 'node:crypto'

export const MIN_PASSWORD_LENGTH = 8

export function safeCompare(expected: string | null | undefined, provided: string | null | undefined): boolean {
    if (!expected || !provided) {
        return false
    }
    const expectedHash = createHash('sha256').update(expected).digest()
    const providedHash = createHash('sha256').update(provided).digest()
    return timingSafeEqual(expectedHash, providedHash)
}

export type EnvRecord = Record<string, string | undefined>

export function getAuthSecret(env: EnvRecord = process.env): string {
    const secret = (env.BETTER_AUTH_SECRET || env.JWT_SECRET || env.NUXT_BETTER_AUTH_SECRET || env.NUXT_JWT_SECRET || '').trim()
    if (!secret) {
        throw new Error('缺少认证密钥：请配置 BETTER_AUTH_SECRET 或 JWT_SECRET')
    }
    if (secret.length < 32) {
        throw new Error('认证密钥长度不足：BETTER_AUTH_SECRET/JWT_SECRET 至少需要 32 个字符')
    }
    return secret
}

export function isEmailVerificationRequired(env: EnvRecord = process.env): boolean {
    const raw = (env.AUTH_REQUIRE_EMAIL_VERIFICATION ?? env.NUXT_AUTH_REQUIRE_EMAIL_VERIFICATION ?? 'true').trim().toLowerCase()
    if (raw === 'false' || raw === '0' || raw === 'off') {
        return false
    }
    if (raw !== 'true' && raw !== '1' && raw !== 'on') {
        throw new Error('AUTH_REQUIRE_EMAIL_VERIFICATION 必须为 true 或 false')
    }
    return true
}

export interface ServerConfigValidation {
    errors: string[]
    warnings: string[]
}

export function validateServerConfig(env: EnvRecord = process.env): ServerConfigValidation {
    const errors: string[] = []
    const warnings: string[] = []
    const secret = (env.BETTER_AUTH_SECRET || env.JWT_SECRET || env.NUXT_BETTER_AUTH_SECRET || env.NUXT_JWT_SECRET || '').trim()
    if (!secret) {
        errors.push('缺少认证密钥：请配置 BETTER_AUTH_SECRET 或 JWT_SECRET')
    } else if (secret.length < 32) {
        errors.push('认证密钥长度不足：BETTER_AUTH_SECRET/JWT_SECRET 至少需要 32 个字符')
    } else if (['xxx', 'changeme', 'replace-me'].includes(secret.toLowerCase())) {
        errors.push('认证密钥仍为占位值，请在部署前更换为高强度随机值')
    }
    const baseUrl = (env.NUXT_BASE_URL || env.BASE_URL || 'http://localhost:3000').trim()
    try {
        const parsed = new URL(baseUrl)
        if (!['http:', 'https:'].includes(parsed.protocol)) {
            errors.push('BASE_URL 必须使用 http 或 https 协议')
        }
        if (env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
            warnings.push('生产环境的 BASE_URL 建议使用 https，以确保认证 Cookie 带 Secure 属性')
        }
    } catch {
        errors.push('BASE_URL 不是合法 URL')
    }
    try {
        isEmailVerificationRequired(env)
    } catch (error: any) {
        errors.push(error?.message || 'AUTH_REQUIRE_EMAIL_VERIFICATION 配置无效')
    }
    if (!env.AFDIAN_WEBHOOK_TOKEN && !env.NUXT_WEBHOOK_TOKEN) {
        warnings.push('未配置 Webhook Token，Webhook 回调将按 fail-closed 拒绝外部请求')
    }
    if (!env.REDIS_URL && env.NODE_ENV === 'production') {
        warnings.push('未配置 REDIS_URL，多实例部署时限流与吊销状态只在单实例生效')
    }
    return { errors, warnings }
}

export function assertServerConfig(env: EnvRecord = process.env): void {
    const { errors, warnings } = validateServerConfig(env)
    for (const warning of warnings) {
        console.warn(`[config] ${warning}`)
    }
    if (errors.length > 0) {
        throw new Error(`服务端配置校验失败：${errors.join('；')}`)
    }
}
