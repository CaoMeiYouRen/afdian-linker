// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { getRollbackSql, runMigration } from '../../scripts/migrations/migrate-t1-better-auth.mjs'
import { isCronAuthorized } from '@/server/utils/auth'
import { assertServerConfig, isEmailVerificationRequired, getAuthSecret, safeCompare, validateServerConfig } from '@/server/utils/security'
import { isUserBanned, toSessionUser } from '@/server/utils/auth-session'

describe('security utilities', () => {
    it('safeCompare compares secrets without plain equality', () => {
        expect(safeCompare('secret-value', 'secret-value')).toBe(true)
        expect(safeCompare('secret-value', 'secret-valuX')).toBe(false)
        expect(safeCompare('', '')).toBe(false)
        expect(safeCompare('secret', null)).toBe(false)
    })

    it('auth secret must be present and at least 32 chars', () => {
        expect(() => getAuthSecret({})).toThrow(/缺少认证密钥/)
        expect(() => getAuthSecret({ JWT_SECRET: 'short' })).toThrow(/至少需要 32/)
        expect(getAuthSecret({ BETTER_AUTH_SECRET: 'a'.repeat(32) })).toBe('a'.repeat(32))
    })

    it('email verification policy defaults true and accepts explicit false', () => {
        expect(isEmailVerificationRequired({})).toBe(true)
        expect(isEmailVerificationRequired({ AUTH_REQUIRE_EMAIL_VERIFICATION: 'false' })).toBe(false)
        expect(() => isEmailVerificationRequired({ AUTH_REQUIRE_EMAIL_VERIFICATION: 'maybe' })).toThrow()
    })

    it('validates production config fail-fast requirements', () => {
        const bad = validateServerConfig({ NODE_ENV: 'production' })
        expect(bad.errors.length).toBeGreaterThan(0)
        expect(validateServerConfig({ NODE_ENV: 'production', BASE_URL: 'https://example.com', NUXT_JWT_SECRET: 'a'.repeat(32) }).errors).toEqual([])
        const good = validateServerConfig({
            NODE_ENV: 'production',
            BASE_URL: 'https://example.com',
            BETTER_AUTH_SECRET: 'a'.repeat(32),
            AUTH_REQUIRE_EMAIL_VERIFICATION: 'true',
            AFDIAN_WEBHOOK_TOKEN: 'x',
            REDIS_URL: 'redis://localhost:6379',
        })
        expect(good.errors).toEqual([])
    })

    it('detects banned users and expired bans', () => {
        expect(isUserBanned({ banned: true, banExpires: null })).toBe(true)
        expect(isUserBanned({ banned: true, banExpires: new Date(Date.now() - 1000) })).toBe(false)
        expect(isUserBanned({ banned: false })).toBe(false)
        const user = toSessionUser({ id: 'u1', role: 'ADMIN', email: 'a@b.com', name: 'nick', banned: false })
        expect(user).toMatchObject({ id: 'u1', role: 'ADMIN', nickname: 'nick', banned: false })
    })

    it('cron authorization requires Bearer prefix and rejects missing secret', () => {
        process.env.CRON_SECRET = 'cron-secret-value'
        const req = (authorization?: string) => ({ headers: new Headers(authorization ? { authorization } : {}) }) as any
        expect(isCronAuthorized(req('Bearer cron-secret-value'))).toBe(true)
        expect(isCronAuthorized(req('cron-secret-value'))).toBe(false)
        expect(isCronAuthorized(req('Bearer wrong'))).toBe(false)
        expect(isCronAuthorized(req())).toBe(false)
        delete process.env.CRON_SECRET
        expect(isCronAuthorized(req('Bearer '))).toBe(false)
    })

    it('migration script is idempotent and supports dry-run', async () => {
        const result = await runMigration({ dryRun: true })
        expect(result.executed).toBe(false)
        expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS afdian_account')
        expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS afdian_session')
        expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS afdian_audit_log')
        expect(result.sql).toContain('DEFAULT pg_catalog.gen_random_uuid()')
        expect(result.sql).toContain('provider_id = \'credential\'')
        expect(getRollbackSql()).toContain('DROP TABLE IF EXISTS afdian_account')
    })
    it('localizes server config validation messages for en locale', () => {
        expect(() => getAuthSecret({}, 'en')).toThrow('Missing auth secret: configure BETTER_AUTH_SECRET or JWT_SECRET')
        expect(() => getAuthSecret({ JWT_SECRET: 'short' }, 'en')).toThrow(/at least 32 characters/)
        expect(() => isEmailVerificationRequired({ AUTH_REQUIRE_EMAIL_VERIFICATION: 'maybe' }, 'en')).toThrow('AUTH_REQUIRE_EMAIL_VERIFICATION must be true or false')

        const en = validateServerConfig({ NODE_ENV: 'production' }, 'en')
        expect(en.errors).toContain('Missing auth secret: configure BETTER_AUTH_SECRET or JWT_SECRET')
        expect(en.warnings).toContain('In production, BASE_URL should use https so auth cookies carry the Secure attribute')
        expect(en.warnings.some((message) => message.includes('Webhook token is not configured'))).toBe(true)
        expect(en.warnings.some((message) => message.includes('REDIS_URL is not configured'))).toBe(true)
        expect(() => assertServerConfig({ NODE_ENV: 'production' }, 'en')).toThrow(/Server configuration validation failed:/)

        const placeholder = validateServerConfig({ BETTER_AUTH_SECRET: 'changeme', BASE_URL: 'ftp://example.com', AUTH_REQUIRE_EMAIL_VERIFICATION: 'maybe' }, 'en')
        expect(placeholder.errors).toContain('Auth secret is too short: BETTER_AUTH_SECRET/JWT_SECRET must be at least 32 characters')
        const strongPlaceholder = validateServerConfig({ BETTER_AUTH_SECRET: 'a'.repeat(32), BASE_URL: 'ftp://example.com', AUTH_REQUIRE_EMAIL_VERIFICATION: 'maybe' }, 'en')
        expect(strongPlaceholder.errors).toContain('BASE_URL must use the http or https protocol')
        expect(strongPlaceholder.errors).toContain('AUTH_REQUIRE_EMAIL_VERIFICATION must be true or false')
        const invalidUrl = validateServerConfig({ BETTER_AUTH_SECRET: 'a'.repeat(32), BASE_URL: 'not a url' }, 'en')
        expect(invalidUrl.errors).toContain('BASE_URL is not a valid URL')

        const zh = validateServerConfig({ NODE_ENV: 'production' })
        expect(zh.errors).toContain('缺少认证密钥：请配置 BETTER_AUTH_SECRET 或 JWT_SECRET')
    })

})
