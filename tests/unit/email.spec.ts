// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { callWithNuxt } from 'nuxt/app'

const mocks = vi.hoisted(() => {
    const saved: any[] = []
    const codeRepo = {
        create: vi.fn((value: any) => ({ ...value })),
        save: vi.fn(async (value: any) => {
            saved.push(value)
            return value
        }),
    }
    const transporter = {
        verify: vi.fn(async () => true),
        sendMail: vi.fn(async (payload: any) => payload),
    }
    return {
        saved,
        codeRepo,
        transporter,
        createTransport: vi.fn(() => transporter),
        runtimeConfig: {
            value: {
                jwtSecret: 'email-test-secret-0123456789abcdef',
                baseUrl: 'https://example.com',
                smtpHost: 'smtp.example.com',
                smtpPort: 465,
                smtpSecure: true,
                smtpUser: 'user',
                smtpPass: 'pass',
                smtpFrom: 'no-reply@example.com',
            } as Record<string, unknown>,
        },
    }
})

vi.mock('nodemailer', () => ({
    default: {
        createTransport: mocks.createTransport,
    },
}))

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => ({
        getRepository: () => mocks.codeRepo,
    }),
}))

vi.mock('@/server/entities/verification-code', () => ({
    VerificationCode: class VerificationCode {},
}))

const { sendResetPasswordEmail, sendResetPasswordEmailByToken, sendVerificationEmailLink, sendVerifyEmail } = await import('@/server/utils/email')

const fakeNuxt = {
    _id: 'nuxt-app',
    get $config() {
        return mocks.runtimeConfig.value
    },
    vueApp: { runWithContext: (fn: () => unknown) => fn() },
} as any

function run<T>(fn: () => Promise<T>): Promise<T> {
    return callWithNuxt(fakeNuxt, fn) as unknown as Promise<T>
}

function lastMail() {
    return mocks.transporter.sendMail.mock.calls.at(-1)?.[0] as { to: string, subject: string, html: string }
}

describe('邮件模板本地化', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.saved.length = 0
        mocks.transporter.verify.mockResolvedValue(true)
        mocks.transporter.sendMail.mockImplementation(async (payload: any) => payload)
    })

    it('发送邮箱验证邮件（默认中文）保留链接与变量替换并转义用户名', async () => {
        await run(() => sendVerifyEmail({
            id: 'user-1',
            username: '<script>alert("x")</script>',
            email: 'old@example.com',
        }, 'target@example.com'))

        expect(mocks.saved[0]).toMatchObject({
            type: 'email_verify',
            userId: 'user-1',
            used: false,
        })
        expect(mocks.saved[0].code).toMatch(/^[a-f0-9]{64}\.[a-f0-9]{64}$/)
        const mail = lastMail()
        expect(mail.to).toBe('target@example.com')
        expect(mail.subject).toBe('邮箱验证')
        expect(mail.html).toContain('尊敬的用户 <b>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</b>，')
        expect(mail.html).toContain('https://example.com/api/user/email-verify-callback?token=')
        expect(mail.html).toContain('链接在1小时内有效，请尽快完成验证。')
        expect(mail.html).not.toContain('<script>')
    })

    it('发送邮箱验证邮件（英文）使用英文模板', async () => {
        await run(() => sendVerifyEmail({
            id: 'user-1',
            username: 'Alice',
            email: 'alice@example.com',
        }, undefined, 'en'))
        const mail = lastMail()
        expect(mail.subject).toBe('Verify your email')
        expect(mail.html).toContain('Hello <b>Alice</b>,')
        expect(mail.html).toContain('Click the link below to verify your email:')
        expect(mail.html).toContain('This link is valid for 1 hour.')
        expect(mail.html).toContain('If you did not request this, please ignore this email.')
    })

    it('发送重置密码邮件（中文/英文）保留 token 与模板变量', async () => {
        await run(() => sendResetPasswordEmail({ id: 'user-1', username: '张三', email: 'u@example.com' }))
        expect(mocks.saved[0]).toMatchObject({ type: 'reset_password', used: false })
        expect(mocks.saved[0].code).toMatch(/^[a-f0-9]{64}$/)
        const zh = lastMail()
        expect(zh.subject).toBe('重置您的密码')
        expect(zh.html).toContain('尊敬的用户 <b>张三</b>，')
        expect(zh.html).toContain('https://example.com/reset-password?token=')
        expect(zh.html).toContain('该链接30分钟内有效，且仅可使用一次。')
        expect(zh.html).toContain('感谢您的配合与支持！')

        await run(() => sendResetPasswordEmail({ id: 'user-1', username: 'Alice', email: 'a@example.com' }, 'en'))
        const en = lastMail()
        expect(en.subject).toBe('Reset your password')
        expect(en.html).toContain('Hello <b>Alice</b>,')
        expect(en.html).toContain('Click the link below to reset your account password:')
        expect(en.html).toContain('This link is valid for 30 minutes and can be used only once.')
        expect(en.html).toContain('Thank you for your cooperation and support!')
    })

    it('better-auth 回调使用的 token 邮件按 locale 渲染并转义 URL/用户名', async () => {
        await run(() => sendVerificationEmailLink({ id: 'u1', username: '<img src=x>', email: 'u@example.com' }, 'token.abc', 'en'))
        const enVerify = lastMail()
        expect(enVerify.subject).toBe('Verify your email')
        expect(enVerify.html).toContain('&lt;img src=x&gt;')
        expect(enVerify.html).toContain('https://example.com/api/user/email-verify-callback?token=token.abc')
        expect(enVerify.html).not.toContain('<img src=x>')

        await run(() => sendResetPasswordEmailByToken({ id: 'u1', email: 'u@example.com' }, 'reset-token', 'en'))
        const enReset = lastMail()
        expect(enReset.subject).toBe('Reset your password')
        expect(enReset.html).toContain('Hello <b>u@example.com</b>,')
        expect(enReset.html).toContain('https://example.com/reset-password?token=reset-token')

        await run(() => sendResetPasswordEmailByToken({ id: 'u1', email: 'u@example.com' }, 'reset-token'))
        expect(lastMail().subject).toBe('重置您的密码')
    })

    it('SMTP 校验失败按 locale 返回本地化错误并带稳定 code', async () => {
        mocks.transporter.verify.mockResolvedValue(false)
        await expect(run(() => sendVerifyEmail({ id: 'u1', email: 'u@example.com' }))).rejects.toMatchObject({
            statusCode: 500,
            message: 'SMTP配置错误',
            data: { code: 'SMTP_CONFIG_ERROR' },
        })
        await expect(run(() => sendResetPasswordEmail({ id: 'u1', email: 'u@example.com' }, 'en'))).rejects.toMatchObject({
            statusCode: 500,
            message: 'SMTP configuration error',
            data: { code: 'SMTP_CONFIG_ERROR' },
        })
        await expect(run(() => sendVerificationEmailLink({ id: 'u1', email: 'u@example.com' }, 't', 'en'))).rejects.toThrow('SMTP configuration error')
        await expect(run(() => sendResetPasswordEmailByToken({ id: 'u1', email: 'u@example.com' }, 't'))).rejects.toThrow('SMTP配置错误')
    })
})
