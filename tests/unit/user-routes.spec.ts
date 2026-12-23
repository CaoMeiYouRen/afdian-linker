// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
    const users = new Map<string, any>()
    const repo = {
        findOneBy: vi.fn(async (where: Record<string, unknown>) => {
            for (const user of users.values()) {
                if (Object.entries(where).every(([key, value]) => (user as any)[key] === value)) {
                    return user
                }
            }
            return null
        }),
        update: vi.fn(async (where: { id: string }, data: Record<string, unknown>) => {
            const existing = users.get(where.id)
            if (existing) {
                users.set(where.id, { ...existing, ...data })
            }
            return { affected: existing ? 1 : 0 }
        }),
    }
    const api = {
        sendVerificationEmail: vi.fn(),
    }
    return { users, repo, api }
})

vi.mock('h3', () => ({
    defineEventHandler: <T>(handler: T) => handler,
    readBody: (event: { body: unknown }) => event.body,
    createError: (input: { statusCode?: number, message?: string, data?: unknown }) => Object.assign(new Error(input.message), input),
}))

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => ({
        getRepository: () => mocks.repo,
    }),
}))

vi.mock('@/server/utils/auth-instance', () => ({
    getAuth: () => ({ api: mocks.api }),
}))

vi.mock('@/server/utils/auth', () => ({
    requireAuth: vi.fn(async () => ({ id: 'user-1', role: 'USER' })),
}))

vi.mock('@/server/utils/auth-session', () => ({
    toWebHeaders: (event: { node?: { req?: { headers?: Record<string, string> } } }) => new Headers(event?.node?.req?.headers || {}),
}))

vi.mock('@/server/utils/request', () => ({
    assertSameOrigin: vi.fn(),
}))

vi.mock('@/server/entities/user', () => ({
    User: class {},
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)

const { default: emailHandler } = await import('@/server/api/user/email.post')
const { default: emailVerifyHandler } = await import('@/server/api/user/email-verify.post')
const { default: infoHandler } = await import('@/server/api/user/info.get')
const { default: nicknameHandler } = await import('@/server/api/user/nickname.post')

function makeEvent(options: { body?: unknown, auth?: unknown, headers?: Record<string, string> } = {}) {
    const headers = options.headers || {}
    return {
        body: options.body,
        context: { auth: options.auth },
        node: { req: { headers }, res: { setHeader: vi.fn(), getHeader: vi.fn() } },
        headers: new Headers(headers),
    } as any
}

function apiError(status: number, code: string, message = code) {
    return Object.assign(new Error(message), { statusCode: status, body: { code, message } })
}

describe('用户资料与邮箱接口本地化', () => {
    beforeEach(() => {
        mocks.users.clear()
        vi.clearAllMocks()
        mocks.api.sendVerificationEmail.mockResolvedValue({ status: true })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
    })

    it('未登录访问邮箱/昵称接口按语言本地化并带 code', async () => {
        await expect(emailHandler(makeEvent({ body: { email: 'a@b.co' }, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Please sign in first',
            data: { code: 'AUTH_NEED_LOGIN' },
        })
        await expect(emailHandler(makeEvent({ body: { email: 'a@b.co' } }))).rejects.toMatchObject({
            statusCode: 401,
            message: '请先登录',
            data: { code: 'AUTH_NEED_LOGIN' },
        })
        const nickname = await nicknameHandler(makeEvent({ body: { nickname: 'n' }, headers: { cookie: 'afdian_locale=en' } }))
        expect(nickname.statusCode).toBe(401)
        expect(nickname.message).toBe('Please sign in first')
        expect(nickname.data).toEqual({ code: 'AUTH_NEED_LOGIN' })
    })

    it('修改邮箱校验、占用、用户不存在与成功消息本地化', async () => {
        await expect(emailHandler(makeEvent({
            body: { email: 'bad', extra: 1 },
            auth: { id: 'user-1' },
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Invalid email format, Request contains an invalid field',
            data: expect.objectContaining({
                code: 'VALIDATION_ERROR',
                issues: [
                    expect.objectContaining({ path: ['email'], message: 'Invalid email format' }),
                    expect.objectContaining({ message: 'Request contains an invalid field' }),
                ],
            }),
        })

        mocks.users.set('other', { id: 'other', email: 'taken@example.com' })
        await expect(emailHandler(makeEvent({
            body: { email: 'taken@example.com' },
            auth: { id: 'user-1' },
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Email is already in use',
            data: { code: 'AUTH_EMAIL_OCCUPIED' },
        })
        await expect(emailHandler(makeEvent({
            body: { email: 'taken@example.com' },
            auth: { id: 'user-1' },
        }))).rejects.toMatchObject({
            statusCode: 400,
            message: '邮箱已被占用',
            data: { code: 'AUTH_EMAIL_OCCUPIED' },
        })

        await expect(emailHandler(makeEvent({
            body: { email: 'new@example.com' },
            auth: { id: 'missing' },
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 404,
            message: 'User not found',
            data: { code: 'AUTH_USER_NOT_FOUND' },
        })

        mocks.users.set('user-1', { id: 'user-1', email: 'old@example.com', emailVerified: true })
        const okEn = await emailHandler(makeEvent({
            body: { email: 'new@example.com' },
            auth: { id: 'user-1' },
            headers: { 'accept-language': 'en', cookie: 'afdian_locale=en' },
        }))
        expect(okEn.statusCode).toBe(200)
        expect(okEn.message).toBe('Email updated. Please check your inbox for the verification email.')
        expect(mocks.repo.update).toHaveBeenCalledWith({ id: 'user-1' }, { email: 'new@example.com', emailVerified: false })
        expect(mocks.api.sendVerificationEmail).toHaveBeenCalledWith({
            body: { email: 'new@example.com', callbackURL: '/' },
            headers: expect.any(Headers),
        })
        const sentHeaders = mocks.api.sendVerificationEmail.mock.calls[0]?.[0]?.headers as Headers
        expect(sentHeaders.get('cookie')).toBe('afdian_locale=en')
        expect(sentHeaders.get('accept-language')).toBe('en')

        const okZh = await emailHandler(makeEvent({
            body: { email: 'zh@example.com' },
            auth: { id: 'user-1' },
        }))
        expect(okZh.message).toBe('邮箱修改成功，请查收验证邮件')
    })

    it('发送验证邮件失败与成功消息本地化并带稳定 code', async () => {
        mocks.users.set('user-1', { id: 'user-1', email: 'user@example.com' })
        mocks.api.sendVerificationEmail.mockRejectedValueOnce(apiError(400, 'EMAIL_MISMATCH'))
        await expect(emailVerifyHandler(makeEvent({ auth: { id: 'user-1' }, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Session email has changed; please sign in again before sending a verification email',
            data: { code: 'AUTH_SESSION_EMAIL_CHANGED' },
        })

        mocks.api.sendVerificationEmail.mockRejectedValueOnce(apiError(500, 'UNKNOWN', 'smtp down'))
        await expect(emailVerifyHandler(makeEvent({ auth: { id: 'user-1' }, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Failed to send verification email',
            data: { code: 'AUTH_VERIFICATION_SEND_FAILED' },
        })

        mocks.api.sendVerificationEmail.mockResolvedValueOnce({ status: true })
        const okEn = await emailVerifyHandler(makeEvent({ auth: { id: 'user-1' }, headers: { 'accept-language': 'en' } }))
        expect(okEn.message).toBe('Verification email sent; please check your inbox')
        const okZh = await emailVerifyHandler(makeEvent({ auth: { id: 'user-1' } }))
        expect(okZh.message).toBe('验证邮件已发送，请查收')
    })

    it('用户信息接口保留返回结构与状态码并本地化消息', async () => {
        const noAuthEn = await infoHandler(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(noAuthEn).toMatchObject({ statusCode: 401, message: 'Please sign in first', data: { code: 'AUTH_NEED_LOGIN' } })
        const noAuthZh = await infoHandler(makeEvent())
        expect(noAuthZh).toMatchObject({ statusCode: 401, message: '请先登录' })

        mocks.users.set('user-1', { id: 'user-1', username: 'u1', password: 'secret' })
        const okEn = await infoHandler(makeEvent({ auth: { id: 'user-1' }, headers: { 'accept-language': 'en' } }))
        expect(okEn.statusCode).toBe(200)
        expect(okEn.message).toBe('Signed in successfully')
        expect(okEn.data).not.toHaveProperty('password')
        expect(okEn.data).toMatchObject({ id: 'user-1', username: 'u1' })

        await expect(infoHandler(makeEvent({ auth: { id: 'missing' }, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Session expired',
            data: { code: 'AUTH_SESSION_EXPIRED' },
        })
    })

    it('修改昵称校验与消息本地化且保持响应结构', async () => {
        await expect(nicknameHandler(makeEvent({
            body: { nickname: '' },
            auth: { id: 'user-1' },
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Nickname is required',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR', issues: [expect.objectContaining({ message: 'Nickname is required' })] }),
        })
        const blank = await nicknameHandler(makeEvent({
            body: { nickname: '   ' },
            auth: { id: 'user-1' },
            headers: { 'accept-language': 'en' },
        }))
        expect(blank).toMatchObject({ statusCode: 400, message: 'Nickname is required', data: { code: 'VALIDATION_ERROR' } })
        const ok = await nicknameHandler(makeEvent({ body: { nickname: '  New Name  ' }, auth: { id: 'user-1' } }))
        expect(ok).toMatchObject({ statusCode: 200, message: 'ok' })
        expect(mocks.repo.update).toHaveBeenCalledWith({ id: 'user-1' }, { nickname: 'New Name' })
    })
})
