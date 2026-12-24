// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
    repo: {
        create: vi.fn((value: any) => value),
        save: vi.fn(async (value: any) => value),
    },
}))

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => ({ getRepository: () => mocks.repo }),
}))

vi.mock('@/server/entities/audit-log', () => ({
    AuditLog: class AuditLog {},
}))

const { recordAuditLog, sanitizeAuditMetadata } = await import('@/server/utils/audit')

describe('审计日志基线：脱敏与字段裁剪', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('递归脱敏密码/token/密钥/cookie 等敏感键并限制深度/长度/数组规模', () => {
        const sanitized = sanitizeAuditMetadata({
            planId: 'plan-1',
            password: 'secret-password',
            newPassword: 'another-secret',
            accessToken: 'token-value',
            apiKey: 'api-key-value',
            headers: { cookie: 'session=abc', authorization: 'Bearer abc', 'user-agent': 'test', safe: 'ok' },
            nested: { secretValue: 'hidden', list: Array.from({ length: 60 }, (_, index) => index) },
            longText: 'x'.repeat(600),
            deep: { a: { b: { c: { d: { e: 1 } } } } },
            bypass: 'kept',
            passed: true,
            invalidDate: new Date('invalid'),
            manyKeys: Object.fromEntries(Array.from({ length: 60 }, (_, index) => [`k${index}`, index])),
            authHeader: 'Bearer value',
            jwt: 'jwt-value',
            privateKey: 'pem',
            pwd: 'pwd-value',
            newPwd: 'new-pwd-value',
            pwdHash: 'hash-value',
            passphrase: 'pass-phrase',
            userPass: 'user-pass',
        })
        expect(sanitized).toMatchObject({
            planId: 'plan-1',
            password: '[redacted]',
            newPassword: '[redacted]',
            accessToken: '[redacted]',
            apiKey: '[redacted]',
            headers: { cookie: '[redacted]', authorization: '[redacted]', 'user-agent': 'test', safe: 'ok' },
            nested: { secretValue: '[redacted]' },
            deep: { a: { b: { c: '[truncated]' } } },
            bypass: 'kept',
            passed: true,
            invalidDate: '[invalid-date]',
            authHeader: '[redacted]',
            jwt: '[redacted]',
            privateKey: '[redacted]',
            pwd: '[redacted]',
            newPwd: '[redacted]',
            pwdHash: '[redacted]',
            passphrase: '[redacted]',
            userPass: '[redacted]',
        })
        expect(Object.keys((sanitized as any)?.manyKeys || {})).toHaveLength(50)
        expect((sanitized as any)?.nested?.list).toHaveLength(50)
        expect(String(sanitized?.longText)).toHaveLength(513)
        expect(JSON.stringify(sanitized)).not.toContain('secret-password')
        expect(JSON.stringify(sanitized)).not.toContain('token-value')
        expect(JSON.stringify(sanitized)).not.toContain('session=abc')
    })

    it('写入审计日志时解析代理 IP、截断 UA 并脱敏 metadata/action', async () => {
        await recordAuditLog({
            node: {
                req: {
                    headers: {
                        'x-forwarded-for': '203.0.113.10, 10.0.0.1',
                        'user-agent': 'a'.repeat(600),
                    },
                },
            },
        } as any, {
            action: 'a'.repeat(150),
            actorId: 'admin-1',
            targetUserId: 'user-1',
            metadata: { reason: 'spam', token: 'topsecret', nested: { password: 'pw' } },
        })
        expect(mocks.repo.create).toHaveBeenCalledWith(expect.objectContaining({
            actorId: 'admin-1',
            targetUserId: 'user-1',
            action: 'a'.repeat(100),
            ipAddress: '203.0.113.10',
            userAgent: 'a'.repeat(512),
            metadata: {
                reason: 'spam',
                token: '[redacted]',
                nested: { password: '[redacted]' },
            },
        }))
        const payload = JSON.stringify(mocks.repo.save.mock.calls[0]?.[0])
        expect(payload).not.toContain('topsecret')
        expect(payload).not.toContain('"pw"')

        await recordAuditLog(null, {
            action: 'plan.create',
            metadata: null,
        })
        expect(mocks.repo.create).toHaveBeenLastCalledWith(expect.objectContaining({
            action: 'plan.create',
            metadata: null,
            ipAddress: null,
            userAgent: null,
        }))

        await recordAuditLog({
            node: { req: { headers: { 'x-real-ip': '198.51.100.2' } } },
        } as any, {
            action: 'order.expire',
            metadata: { count: 1 },
        })
        expect(mocks.repo.create).toHaveBeenLastCalledWith(expect.objectContaining({ ipAddress: '198.51.100.2' }))
    })
})
