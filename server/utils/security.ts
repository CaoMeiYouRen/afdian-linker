import { createHash, timingSafeEqual } from 'node:crypto'
import { getMessage, normalizeAppLocale, type AppLocale } from './i18n'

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

export function getAuthSecret(env: EnvRecord = process.env, locale: AppLocale = 'zh-CN'): string {
    const secret = (env.BETTER_AUTH_SECRET || env.JWT_SECRET || env.NUXT_BETTER_AUTH_SECRET || env.NUXT_JWT_SECRET || '').trim()
    if (!secret) {
        throw new Error(getMessage(locale, 'errors.SECURITY_AUTH_SECRET_MISSING'))
    }
    if (secret.length < 32) {
        throw new Error(getMessage(locale, 'errors.SECURITY_AUTH_SECRET_TOO_SHORT'))
    }
    return secret
}

export function isEmailVerificationRequired(env: EnvRecord = process.env, locale: AppLocale = 'zh-CN'): boolean {
    const raw = (env.AUTH_REQUIRE_EMAIL_VERIFICATION ?? env.NUXT_AUTH_REQUIRE_EMAIL_VERIFICATION ?? 'true').trim().toLowerCase()
    if (raw === 'false' || raw === '0' || raw === 'off') {
        return false
    }
    if (raw !== 'true' && raw !== '1' && raw !== 'on') {
        throw new Error(getMessage(locale, 'errors.SECURITY_EMAIL_VERIFICATION_INVALID'))
    }
    return true
}

export interface ServerConfigValidation {
    errors: string[]
    warnings: string[]
}

export function validateServerConfig(env: EnvRecord = process.env, locale: AppLocale = 'zh-CN'): ServerConfigValidation {
    const errors: string[] = []
    const warnings: string[] = []
    const t = (key: string) => getMessage(locale, key)
    const secret = (env.BETTER_AUTH_SECRET || env.JWT_SECRET || env.NUXT_BETTER_AUTH_SECRET || env.NUXT_JWT_SECRET || '').trim()
    if (!secret) {
        errors.push(t('errors.SECURITY_AUTH_SECRET_MISSING'))
    } else if (secret.length < 32) {
        errors.push(t('errors.SECURITY_AUTH_SECRET_TOO_SHORT'))
    } else if (['xxx', 'changeme', 'replace-me'].includes(secret.toLowerCase())) {
        errors.push(t('errors.SECURITY_AUTH_SECRET_PLACEHOLDER'))
    }
    const baseUrl = (env.NUXT_BASE_URL || env.BASE_URL || 'http://localhost:3000').trim()
    try {
        const parsed = new URL(baseUrl)
        if (!['http:', 'https:'].includes(parsed.protocol)) {
            errors.push(t('errors.SECURITY_BASE_URL_PROTOCOL'))
        }
        if (env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
            warnings.push(t('errors.SECURITY_BASE_URL_HTTPS_WARNING'))
        }
    } catch {
        errors.push(t('errors.SECURITY_BASE_URL_INVALID'))
    }
    try {
        isEmailVerificationRequired(env, locale)
    } catch (error: any) {
        errors.push(error?.message || t('errors.SECURITY_EMAIL_VERIFICATION_CONFIG_INVALID'))
    }
    if (!env.AFDIAN_WEBHOOK_TOKEN && !env.NUXT_WEBHOOK_TOKEN) {
        warnings.push(t('errors.SECURITY_WEBHOOK_TOKEN_WARNING'))
    }
    if (!env.REDIS_URL && env.NODE_ENV === 'production') {
        warnings.push(t('errors.SECURITY_REDIS_URL_WARNING'))
    }
    return { errors, warnings }
}

export function assertServerConfig(env: EnvRecord = process.env, locale: AppLocale = 'zh-CN'): void {
    const { errors, warnings } = validateServerConfig(env, locale)
    for (const warning of warnings) {
        console.warn(`[config] ${warning}`)
    }
    if (errors.length > 0) {
        const separator = normalizeAppLocale(locale) === 'en' ? '; ' : '；'
        throw new Error(getMessage(locale, 'errors.SECURITY_CONFIG_VALIDATION_FAILED', { errors: errors.join(separator) }))
    }
}
