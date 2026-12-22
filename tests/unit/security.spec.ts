// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { getRollbackSql, runMigration } from '../../scripts/migrations/migrate-t1-better-auth.mjs'
import { isCronAuthorized } from '@/server/utils/auth'
import { isEmailVerificationRequired, getAuthSecret, safeCompare, validateServerConfig } from '@/server/utils/security'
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
})
