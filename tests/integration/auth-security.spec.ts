// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryDb } from '../helpers/memory-db'

const mocks = vi.hoisted(() => ({
    db: { current: null as any },
    accounts: new Map<string, { userId: string, password: string, email: string }>(),
    activeUserId: { value: '' as string },
    resetUserId: { value: '' as string },
    revokeSessions: vi.fn(),
    deleteCookie: vi.fn(),
    ip: '10.0.0.1',
    signUpEmail: vi.fn(),
    signInUsername: vi.fn(),
    getSession: vi.fn(),
    signOut: vi.fn(),
    changePassword: vi.fn(),
    setPassword: vi.fn(),
    resetPassword: vi.fn(),
    requestPasswordReset: vi.fn(),
    sendVerificationEmail: vi.fn(),
    findVerificationValue: vi.fn(),
}))

function apiError(status: number, code: string, message = code) {
    return Object.assign(new Error(message), { statusCode: status, body: { code, message } })
}

vi.mock('h3', () => ({
    defineEventHandler: <T>(handler: T) => handler,
    readBody: (event: { body?: unknown }) => event.body,
    deleteCookie: mocks.deleteCookie,
    createError: (input: { statusCode?: number, message?: string, data?: unknown }) => Object.assign(new Error(input.message), input),
}))

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => mocks.db.current.dataSource,
}))

vi.mock('@/server/utils/session', () => ({
    SESSION_KEY: 'auth_session',
    revokeUserSessions: mocks.revokeSessions,
}))

vi.mock('@/server/utils/auth-instance', () => ({
    getAuth: () => ({
        api: {
            signUpEmail: mocks.signUpEmail,
            signInUsername: mocks.signInUsername,
            getSession: mocks.getSession,
            signOut: mocks.signOut,
            changePassword: mocks.changePassword,
            setPassword: mocks.setPassword,
            resetPassword: mocks.resetPassword,
            requestPasswordReset: mocks.requestPasswordReset,
            sendVerificationEmail: mocks.sendVerificationEmail,
        },
        $context: Promise.resolve({
            internalAdapter: {
                findVerificationValue: mocks.findVerificationValue,
            },
        }),
    }),
}))

vi.mock('@/server/entities/user', () => ({
    User: class User {},
    UserRole: { USER: 'USER', ADMIN: 'ADMIN' },
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('readBody', (event: { body?: unknown }) => event.body)
vi.stubGlobal('getRequestIP', () => mocks.ip)

const { default: loginHandler } = await import('@/server/api/auth/login.post')
const { default: registerHandler } = await import('@/server/api/auth/register.post')
const { default: changePasswordHandler } = await import('@/server/api/auth/change-password.post')
const { default: logoutHandler } = await import('@/server/api/auth/logout.post')
const { default: resetPasswordHandler } = await import('@/server/api/auth/reset-password.post')
const { default: verifyHandler } = await import('@/server/api/auth/verify.post')

function makeEvent(options: { body?: unknown, headers?: Record<string, string> } = {}) {
    const headers = { 'sec-fetch-site': 'same-origin', ...options.headers }
    const responseHeaders = new Map<string, string | string[]>()
    return {
        body: options.body,
        context: {},
        node: {
            req: { headers, url: '/api/auth/test' },
            res: {
                setHeader: vi.fn((key: string, value: string | string[]) => responseHeaders.set(key, value)),
                getHeader: vi.fn((key: string) => responseHeaders.get(key)),
            },
        },
        headers: new Headers(headers),
        responseHeaders,
    } as any
}

function createSessionHeaders(userId: string, extra: Record<string, string> = {}) {
    return { cookie: `afdian_session=${userId}`, ...extra }
}

describe('认证安全集成流程', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.accounts.clear()
        mocks.activeUserId.value = ''
        mocks.resetUserId.value = ''
        vi.stubEnv('REDIS_URL', '')
        mocks.db.current = createMemoryDb({ users: [] })
        mocks.signUpEmail.mockImplementation(async ({ body }: any) => {
            const users = [...mocks.db.current.state.users.values()]
            if (users.some((user: any) => user.email === body.email || user.username === body.username)) {
                throw apiError(422, 'USERNAME_IS_ALREADY_TAKEN')
            }
            const id = `user-${users.length + 1}`
            const user = await mocks.db.current.userRepo.save({
                id,
                username: body.username,
                email: body.email,
                nickname: body.name,
                emailVerified: false,
                role: 'USER',
                banned: false,
            })
            mocks.accounts.set(body.username, { userId: user.id, password: body.password, email: body.email })
            return {
                headers: new Headers([['set-cookie', `session=${user.id}`]]),
                response: { user: { id: user.id } },
            }
        })
        mocks.signInUsername.mockImplementation(async ({ body }: any) => {
            const account = mocks.accounts.get(body.username)
            if (!account || account.password !== body.password) {
                throw apiError(401, 'INVALID_EMAIL_OR_PASSWORD')
            }
            const user = mocks.db.current.state.users.get(account.userId)
            if (!user) {
                throw apiError(401, 'INVALID_EMAIL_OR_PASSWORD')
            }
            if (user.emailVerified === false) {
                throw apiError(403, 'EMAIL_NOT_VERIFIED')
            }
            return {
                headers: new Headers([['set-cookie', `better-auth.session_token=${user.id}`]]),
                response: { token: `token-${user.id}`, user: { id: user.id } },
            }
        })
        mocks.getSession.mockImplementation(async ({ headers }: { headers: Headers }) => {
            const cookie = headers.get('cookie') || ''
            const match = cookie.match(/(?:^|;\s*)afdian_session=([^;]+)/)
            const user = match ? mocks.db.current.state.users.get(match[1]) : null
            if (!user) {
                return { headers: new Headers(), response: null }
            }
            mocks.activeUserId.value = user.id
            return { headers: new Headers(), response: { session: { id: `sess-${user.id}` }, user } }
        })
        mocks.changePassword.mockImplementation(async ({ body }: any) => {
            const user = mocks.db.current.state.users.get(mocks.activeUserId.value)
            const account = [...mocks.accounts.values()].find((item) => item.userId === user?.id)
            if (!account) {
                throw apiError(400, 'CREDENTIAL_ACCOUNT_NOT_FOUND')
            }
            if (account.password !== body.currentPassword) {
                throw apiError(400, 'INVALID_PASSWORD')
            }
            account.password = body.newPassword
            return { headers: new Headers() }
        })
        mocks.setPassword.mockImplementation(async ({ body }: any) => {
            const userId = mocks.activeUserId.value
            const existing = [...mocks.accounts.values()].find((item) => item.userId === userId)
            if (existing) {
                existing.password = body.newPassword
            } else {
                mocks.accounts.set('third-party', { userId, password: body.newPassword, email: '' })
            }
            return { headers: new Headers() }
        })
        mocks.resetPassword.mockImplementation(async ({ body }: any) => {
            if (body.token !== 'valid-reset-token') {
                throw apiError(400, 'INVALID_TOKEN')
            }
            const account = [...mocks.accounts.values()].find((item) => item.userId === mocks.resetUserId.value)
            if (account) {
                account.password = body.newPassword
            }
            return { status: true }
        })
        mocks.findVerificationValue.mockImplementation(async (identifier: string) => identifier === 'reset-password:valid-reset-token' ? { value: mocks.resetUserId.value } : null)
        mocks.requestPasswordReset.mockResolvedValue({ status: true })
        mocks.sendVerificationEmail.mockResolvedValue({ status: true })
        mocks.signOut.mockResolvedValue({
            headers: new Headers([['set-cookie', 'better-auth.session_token=; Max-Age=0']]),
        })
    })

    it('注册/重复注册防枚举/邮箱验证/登录/封禁流程', async () => {
        const registerEvent = makeEvent({
            body: { username: 'alice', nickname: 'Alice', email: 'alice@example.com', password: 'password123' },
            headers: { 'accept-language': 'en' },
        })
        const registered: any = await registerHandler(registerEvent)
        expect(registered.statusCode).toBe(200)
        expect(registered.message).toBe('Registered successfully. Please check your inbox for the verification email.')
        const user = [...mocks.db.current.state.users.values()][0]
        expect(user).toMatchObject({ username: 'alice', email: 'alice@example.com', emailVerified: false, initialPassword: false, initialEmail: false, role: 'USER' })
        expect(registerEvent.responseHeaders.get('set-cookie')).toContain('session=user-1')

        const duplicateEvent = makeEvent({
            body: { username: 'alice', nickname: 'Alice 2', email: 'alice2@example.com', password: 'password123' },
            headers: { 'accept-language': 'en' },
        })
        const duplicate: any = await registerHandler(duplicateEvent)
        expect(duplicate.statusCode).toBe(200)
        expect(duplicate.message).toBe(registered.message)
        expect(mocks.db.current.state.users.size).toBe(1)

        await expect(loginHandler(makeEvent({
            body: { username: 'alice', password: 'password123' },
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 403,
            message: expect.stringContaining('Email not verified'),
            data: { code: 'AUTH_EMAIL_NOT_VERIFIED' },
        })

        await mocks.db.current.userRepo.update(user.id, { emailVerified: true })
        const loginEvent = makeEvent({
            body: { username: 'alice', password: 'password123' },
            headers: { 'accept-language': 'en' },
        })
        const login: any = await loginHandler(loginEvent)
        expect(login.statusCode).toBe(200)
        expect(login.message).toBe('Signed in successfully')
        expect(login.data).toMatchObject({
            requirePasswordChange: false,
            requireEmailChange: false,
            requireEmailVerification: false,
            token: 'token-user-1',
        })
        expect(loginEvent.responseHeaders.get('set-cookie')).toContain('better-auth.session_token=user-1')

        for (const credentials of [
            { username: 'alice', password: 'wrongpass' },
            { username: 'nobody', password: 'wrongpass' },
        ]) {
            await expect(loginHandler(makeEvent({ body: credentials, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
                statusCode: 401,
                message: 'Invalid username or password',
                data: { code: 'AUTH_INVALID_CREDENTIALS' },
            })
        }

        await mocks.db.current.userRepo.update(user.id, { banned: true })
        await expect(loginHandler(makeEvent({
            body: { username: 'alice', password: 'password123' },
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 403,
            message: 'This account has been banned',
            data: { code: 'AUTH_ACCOUNT_BANNED' },
        })
        expect(mocks.revokeSessions).toHaveBeenCalledWith(user.id)
    })

    it('登录后可改密、校验当前密码/长度并保持会话与初始密码标记', async () => {
        await mocks.db.current.userRepo.save({
            id: 'user-1',
            username: 'alice',
            nickname: 'Alice',
            email: 'alice@example.com',
            emailVerified: true,
            initialPassword: true,
            role: 'USER',
        })
        mocks.accounts.set('alice', { userId: 'user-1', password: 'oldpassword', email: 'alice@example.com' })

        await expect(changePasswordHandler(makeEvent({
            body: { oldPassword: 'oldpassword', newPassword: 'newpassword123' },
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Please sign in first',
            data: { code: 'AUTH_NEED_LOGIN' },
        })

        const authHeaders = createSessionHeaders('user-1', { 'accept-language': 'en' })
        await expect(changePasswordHandler(makeEvent({
            body: { oldPassword: '', newPassword: 'newpassword123' },
            headers: authHeaders,
        }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Please enter your current password',
            data: { code: 'AUTH_CURRENT_PASSWORD_REQUIRED' },
        })
        await expect(changePasswordHandler(makeEvent({
            body: { oldPassword: 'wrongpassword', newPassword: 'newpassword123' },
            headers: authHeaders,
        }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Current password is incorrect',
            data: { code: 'AUTH_CURRENT_PASSWORD_INCORRECT' },
        })
        await expect(changePasswordHandler(makeEvent({
            body: { oldPassword: 'oldpassword', newPassword: 'short' },
            headers: authHeaders,
        }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Password must be at least 8 characters',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })

        const changed: any = await changePasswordHandler(makeEvent({
            body: { oldPassword: 'oldpassword', newPassword: 'newpassword123' },
            headers: authHeaders,
        }))
        expect(changed.statusCode).toBe(200)
        expect(changed.message).toBe('Password changed successfully')
        expect(mocks.db.current.state.users.get('user-1').initialPassword).toBe(false)
        expect(mocks.accounts.get('alice')?.password).toBe('newpassword123')

        await expect(loginHandler(makeEvent({
            body: { username: 'alice', password: 'oldpassword' },
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({ statusCode: 401 })
        await expect(loginHandler(makeEvent({
            body: { username: 'alice', password: 'newpassword123' },
            headers: { 'accept-language': 'en' },
        }))).resolves.toMatchObject({ statusCode: 200 })
    })

    it('重置密码、旧登录态校验接口与本地化校验/回退', async () => {
        await mocks.db.current.userRepo.save({
            id: 'user-1',
            username: 'alice',
            nickname: 'Alice',
            email: 'alice@example.com',
            password: 'synthetic-password-hash',
            emailVerified: true,
            initialPassword: true,
            role: 'USER',
        })
        mocks.accounts.set('alice', { userId: 'user-1', password: 'oldpassword', email: 'alice@example.com' })
        mocks.resetUserId.value = 'user-1'

        await expect(resetPasswordHandler(makeEvent({
            body: { token: 'valid-reset-token', password: 'short' },
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Password must be at least 8 characters',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
        await expect(resetPasswordHandler(makeEvent({
            body: { token: 'expired-token', password: 'newpassword123' },
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Reset link is invalid or has expired',
            data: { code: 'AUTH_RESET_LINK_INVALID' },
        })
        const reset: any = await resetPasswordHandler(makeEvent({
            body: { token: 'valid-reset-token', password: 'newpassword123' },
            headers: { 'accept-language': 'en' },
        }))
        expect(reset.statusCode).toBe(200)
        expect(reset.message).toBe('Password reset successfully')
        expect(mocks.db.current.state.users.get('user-1').initialPassword).toBe(false)
        expect(mocks.accounts.get('alice')?.password).toBe('newpassword123')

        await expect(verifyHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Please sign in first',
            data: { code: 'AUTH_NEED_LOGIN' },
        })
        const verified: any = await verifyHandler(makeEvent({
            headers: createSessionHeaders('user-1', { 'accept-language': 'en' }),
        }))
        expect(verified.statusCode).toBe(200)
        expect(verified.message).toBe('Signed in successfully')
        expect(verified.data).not.toHaveProperty('password')
        expect(JSON.stringify(verified.data)).not.toContain('synthetic-password-hash')
    })

    it('登出同源校验与成功响应本地化', async () => {
        await expect(logoutHandler(makeEvent({
            headers: { 'sec-fetch-site': 'cross-site', 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 403,
            message: 'Cross-site request rejected',
            data: { code: 'REQUEST_CROSS_SITE_REJECTED' },
        })
        expect(mocks.signOut).not.toHaveBeenCalled()

        const event = makeEvent({ headers: { 'accept-language': 'en' } })
        const result: any = await logoutHandler(event)
        expect(result.statusCode).toBe(200)
        expect(result.message).toBe('Signed out')
        expect(mocks.signOut).toHaveBeenCalledTimes(1)
        expect(mocks.deleteCookie).toHaveBeenCalledWith(event, 'auth_session', expect.objectContaining({ httpOnly: true }))
        expect(String(event.responseHeaders.get('set-cookie'))).toContain('Max-Age=0')
    })

    it('登录接口真实限流在超过阈值后返回 429 与稳定 code', async () => {
        mocks.signInUsername.mockRejectedValue(apiError(401, 'INVALID_EMAIL_OR_PASSWORD'))
        const username = `rate-user-${Date.now()}`
        for (let attempt = 0; attempt < 10; attempt += 1) {
            await expect(loginHandler(makeEvent({
                body: { username, password: 'wrong' },
                headers: { 'accept-language': 'en' },
            }))).rejects.toMatchObject({ statusCode: 401, data: { code: 'AUTH_INVALID_CREDENTIALS' } })
        }
        await expect(loginHandler(makeEvent({
            body: { username, password: 'wrong' },
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 429,
            message: 'Too many requests, please try again later',
            data: { code: 'RATE_LIMITED' },
        })
    })

    afterEach(() => {
        vi.unstubAllEnvs()
    })
})
