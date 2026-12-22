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
        create: vi.fn((data: any) => data),
        save: vi.fn(async (data: any) => {
            const id = data.id || `saved-${users.size + 1}`
            const saved = { ...data, id }
            users.set(id, saved)
            return saved
        }),
    }
    const api = {
        signInUsername: vi.fn(),
        signUpEmail: vi.fn(),
        requestPasswordReset: vi.fn(),
        signOut: vi.fn(),
        changePassword: vi.fn(),
        setPassword: vi.fn(),
        resetPassword: vi.fn(),
        sendVerificationEmail: vi.fn(),
        verifyEmail: vi.fn(),
    }
    return { users, repo, api }
})

vi.mock('h3', () => ({
    defineEventHandler: <T>(handler: T) => handler,
    readBody: (event: { body: unknown }) => event.body,
    deleteCookie: vi.fn(),
    createError: (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input),
    getQuery: (event: { query: unknown }) => event.query,
    sendRedirect: (_event: unknown, location: string) => ({ location }),
    getRouterParam: (event: { params?: Record<string, string> }, key: string) => event.params?.[key],
}))

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => ({
        getRepository: () => mocks.repo,
    }),
}))

vi.mock('@/server/utils/auth-instance', () => ({
    getAuth: () => ({
        api: mocks.api,
        $context: Promise.resolve({
            internalAdapter: {
                findVerificationValue: vi.fn(async () => ({ value: 'user-1' })),
            },
            authCookies: { sessionToken: { name: 'better-auth.session_token', attributes: { path: '/', httpOnly: true, sameSite: 'strict', maxAge: 86400 } } },
            secret: 'test-secret',
        }),
    }),
}))

vi.mock('@/server/utils/session', () => ({
    SESSION_KEY: 'auth_session',
    revokeUserSessions: vi.fn(),
    setAuthSession: vi.fn(),
    clearAuthSession: vi.fn(),
}))

vi.mock('@/server/utils/auth', () => ({
    requireAuth: vi.fn(async () => ({ id: 'user-1', role: 'USER' })),
}))

vi.mock('@/server/utils/request', () => ({
    assertSameOrigin: vi.fn(),
}))

vi.mock('@/server/utils/rate-limit', () => ({
    rateLimit: vi.fn(async () => undefined),
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('createError', (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input))
vi.stubGlobal('readBody', (event: { body: unknown }) => event.body)

const { default: loginHandler } = await import('@/server/api/auth/login.post')
const { default: registerHandler } = await import('@/server/api/auth/register.post')
const { default: forgotHandler } = await import('@/server/api/auth/forgot-password.post')
const { default: logoutHandler } = await import('@/server/api/auth/logout.post')
const { default: changePasswordHandler } = await import('@/server/api/auth/change-password.post')
const { default: resetPasswordHandler } = await import('@/server/api/auth/reset-password.post')

function makeEvent(body?: unknown) {
    return {
        body,
        node: { req: { headers: { 'sec-fetch-site': 'same-origin' } }, res: { setHeader: vi.fn(), getHeader: vi.fn() } },
        headers: new Headers({ origin: 'http://localhost:3000' }),
    } as any
}

function apiError(status: number, code: string, message = code) {
    return Object.assign(new Error(message), { statusCode: status, body: { code, message } })
}

describe('认证路由安全语义', () => {
    beforeEach(() => {
        mocks.users.clear()
        vi.clearAllMocks()
        mocks.api.signOut.mockResolvedValue({ headers: new Headers(), response: { success: true } })
        mocks.api.requestPasswordReset.mockResolvedValue({ status: true })
        mocks.api.resetPassword.mockResolvedValue({ status: true })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
        vi.stubGlobal('createError', (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input))
        vi.stubGlobal('readBody', (event: { body: unknown }) => event.body)
    })

    it('登录失败对不存在用户与错误密码返回一致的状态和消息', async () => {
        mocks.api.signInUsername.mockRejectedValue(apiError(401, 'INVALID_USERNAME_OR_PASSWORD'))
        await expect(loginHandler(makeEvent({ username: 'nobody', password: 'wrongpass' }))).rejects.toMatchObject({
            statusCode: 401,
            message: '用户名或密码错误',
        })
        mocks.api.signInUsername.mockRejectedValue(apiError(401, 'INVALID_EMAIL_OR_PASSWORD'))
        await expect(loginHandler(makeEvent({ username: 'user', password: 'wrongpass' }))).rejects.toMatchObject({
            statusCode: 401,
            message: '用户名或密码错误',
        })
    })

    it('未验证邮箱返回明确提示（仅密码正确时）', async () => {
        mocks.api.signInUsername.mockRejectedValue(apiError(403, 'EMAIL_NOT_VERIFIED'))
        await expect(loginHandler(makeEvent({ username: 'user', password: 'correctpass' }))).rejects.toMatchObject({
            statusCode: 403,
            message: expect.stringContaining('邮箱尚未验证'),
        })
    })

    it('登录成功返回正确的邮箱验证/初始密码标志', async () => {
        mocks.users.set('user-1', { id: 'user-1', initialPassword: true, initialEmail: false, emailVerified: false })
        mocks.api.signInUsername.mockResolvedValue({
            headers: new Headers(),
            response: { token: 'token-1', user: { id: 'user-1' } },
        })
        const result = await loginHandler(makeEvent({ username: 'user', password: 'correctpass' }))
        expect(result.data).toMatchObject({
            requirePasswordChange: true,
            requireEmailChange: false,
            requireEmailVerification: true,
            token: 'token-1',
        })
    })

    it('注册重复用户名/邮箱返回与成功一致的响应，避免枚举', async () => {
        mocks.api.signUpEmail.mockRejectedValue(apiError(422, 'USERNAME_IS_ALREADY_TAKEN'))
        const result = await registerHandler(makeEvent({
            username: 'taken',
            nickname: 'Taken',
            email: 'new@example.com',
            password: 'password123',
        }))
        expect(result.statusCode).toBe(200)
        expect(result.message).toBe('注册成功，请查收验证邮件')
    })

    it('注册成功初始化用户字段并返回统一文案', async () => {
        mocks.api.signUpEmail.mockResolvedValue({
            headers: new Headers(),
            response: { user: { id: 'new-user' } },
        })
        mocks.users.set('new-user', { id: 'new-user', username: 'newuser' })
        const result = await registerHandler(makeEvent({
            username: 'newuser',
            nickname: 'New User',
            email: 'new@example.com',
            password: 'password123',
        }))
        expect(result.statusCode).toBe(200)
        expect(mocks.repo.update).toHaveBeenCalledWith({ id: 'new-user' }, expect.objectContaining({
            nickname: 'New User',
            initialPassword: false,
            initialEmail: false,
            emailVerified: false,
            role: 'USER',
        }))
    })

    it('忘记密码对存在/不存在/发信异常都返回统一响应', async () => {
        mocks.api.requestPasswordReset.mockResolvedValueOnce({ status: true })
        const a = await forgotHandler(makeEvent({ email: 'exists@example.com' }))
        mocks.api.requestPasswordReset.mockRejectedValueOnce(new Error('smtp down'))
        const b = await forgotHandler(makeEvent({ email: 'missing@example.com' }))
        expect(a.message).toBe(b.message)
        expect(a.statusCode).toBe(200)
        expect(b.statusCode).toBe(200)
    })

    it('登出调用 better-auth signOut 吊销会话并返回成功', async () => {
        const event = makeEvent()
        const result = await logoutHandler(event)
        expect(mocks.api.signOut).toHaveBeenCalledTimes(1)
        expect(result.statusCode).toBe(200)
        expect(result.message).toBe('登出成功')
    })

    it('改密校验最小密码长度并拒绝缺少当前密码', async () => {
        await expect(changePasswordHandler(makeEvent({ oldPassword: '', newPassword: 'password123' }))).rejects.toMatchObject({
            statusCode: 400,
        })
        await expect(changePasswordHandler(makeEvent({ oldPassword: 'oldpass123', newPassword: 'short' }))).rejects.toMatchObject({
            statusCode: 400,
        })
    })

    it('重置密码调用 better-auth resetPassword 并更新初始密码标记', async () => {
        mocks.users.set('user-1', { id: 'user-1', initialPassword: true })
        const result = await resetPasswordHandler(makeEvent({ token: 'reset-token', password: 'password123' }))
        expect(mocks.api.resetPassword).toHaveBeenCalledWith({
            body: { token: 'reset-token', newPassword: 'password123' },
        })
        expect(mocks.repo.update).toHaveBeenCalledWith('user-1', { initialPassword: false })
        expect(result.statusCode).toBe(200)
    })
})
