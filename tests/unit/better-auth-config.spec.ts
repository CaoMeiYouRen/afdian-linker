// @vitest-environment node

import { describe, expect, it, vi } from 'vitest'

vi.mock('@/server/utils/email', () => ({
    sendResetPasswordEmailByToken: vi.fn(async () => undefined),
    sendVerificationEmailLink: vi.fn(async () => undefined),
}))

describe('better-auth 配置', () => {
    it('配置 username 插件、bcrypt、邮箱验证与自定义表/字段映射', async () => {
        process.env.BETTER_AUTH_SECRET = 'better-auth-test-secret-0123456789abcdef'
        process.env.BASE_URL = 'http://localhost:3000'
        process.env.DATABASE_URL = 'postgres://user:pass@localhost:5432/test'
        process.env.AUTH_REQUIRE_EMAIL_VERIFICATION = 'true'
        const { getAuth, closeAuth } = await import('@/server/utils/auth-instance')
        const auth = getAuth()
        expect(auth.options.basePath).toBe('/api/auth')
        expect(auth.options.emailAndPassword?.enabled).toBe(true)
        expect(auth.options.emailAndPassword?.requireEmailVerification).toBe(true)
        expect(auth.options.emailAndPassword?.autoSignIn).toBe(false)
        expect(auth.options.emailAndPassword?.revokeSessionsOnPasswordReset).toBe(true)
        expect(auth.options.user?.modelName).toBe('afdian_user')
        expect(auth.options.session?.modelName).toBe('afdian_session')
        expect(auth.options.account?.modelName).toBe('afdian_account')
        expect(auth.options.verification?.modelName).toBe('afdian_verification')
        expect(auth.options.advanced?.database?.generateId).toBe('uuid')
        expect(auth.options.plugins?.length).toBeGreaterThan(0)
        await closeAuth()
    })
    it('透传请求 locale 到邮件发送函数', async () => {
        process.env.BETTER_AUTH_SECRET = 'better-auth-test-secret-0123456789abcdef'
        process.env.BASE_URL = 'http://localhost:3000'
        process.env.DATABASE_URL = 'postgres://user:pass@localhost:5432/test'
        process.env.AUTH_REQUIRE_EMAIL_VERIFICATION = 'true'
        const emailMock = await import('@/server/utils/email')
        vi.clearAllMocks()
        const { getAuth, closeAuth } = await import('@/server/utils/auth-instance')
        const auth = getAuth()
        const user = { id: 'u1', email: 'u@example.com', username: 'u' }
        const enRequest = new Request('http://localhost/api/auth/forget-password?lang=en', {
            headers: { cookie: 'afdian_locale=en' },
        })
        await auth.options.emailAndPassword?.sendResetPassword?.({ user, token: 'reset-token' } as any, enRequest)
        expect(emailMock.sendResetPasswordEmailByToken).toHaveBeenCalledWith(user, 'reset-token', 'en')

        const zhRequest = new Request('http://localhost/api/auth/send-verification-email', {
            headers: { 'accept-language': 'zh-CN' },
        })
        await auth.options.emailVerification?.sendVerificationEmail?.({ user, token: 'verify-token' } as any, zhRequest)
        expect(emailMock.sendVerificationEmailLink).toHaveBeenCalledWith(user, 'verify-token', 'zh-CN')

        await closeAuth()
    })

})
