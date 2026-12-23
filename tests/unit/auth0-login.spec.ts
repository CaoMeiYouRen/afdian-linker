// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
    const users: any[] = []
    return {
        users,
        payload: { value: {} as Record<string, unknown> },
        verifyError: { value: null as Error | null },
        setAuthSession: vi.fn(),
        repo: {
            findOneBy: vi.fn(async (where: Record<string, unknown>) => users.find((user) => Object.entries(where).every(([key, value]) => user[key] === value)) ?? null),
            create: vi.fn((data: any) => ({ ...data, id: `new-${users.length + 1}` })),
            save: vi.fn(async (user: any) => {
                if (!users.includes(user)) {
                    users.push(user)
                }
                return user
            }),
        },
    }
})

vi.mock('h3', () => ({
    readBody: (event: { body: unknown }) => event.body,
    createError: (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input),
}))

vi.mock('jsonwebtoken', () => ({
    default: {
        decode: () => ({ header: { kid: 'test-kid' }, payload: mocks.payload.value }),
        verify: (_token: string, _key: string, _options: unknown, callback: (error: Error | null, payload: unknown) => void) => callback(mocks.verifyError.value, mocks.payload.value),
    },
}))

vi.mock('jwks-rsa', () => ({
    JwksClient: class {
        async getSigningKey() {
            return { getPublicKey: () => 'public-key' }
        }
    },
}))

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => ({ getRepository: () => mocks.repo }),
}))

vi.mock('@/server/utils/session', () => ({
    setAuthSession: mocks.setAuthSession,
    linkExternalAuthAccount: vi.fn(async () => undefined),
}))

vi.mock('@/server/entities/user', () => ({
    User: class {},
    UserRole: { USER: 'USER', ADMIN: 'ADMIN' },
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('createError', (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input))

// 模块加载时会读取 Auth0 配置，测试前提供最小可用值
process.env.VITE_AUTH0_DOMAIN = 'tenant.example.com'
process.env.VITE_AUTH0_CLIENT_ID = 'test-client-id'

const { default: handler } = await import('@/server/api/auth/auth0-login.post')

function makeEvent(headers: Record<string, string> = {}) {
    return {
        body: { token: 'fake-token' },
        node: { req: { headers } },
        headers: new Headers(headers),
    } as any
}

async function loginWith(payload: Record<string, unknown>, headers: Record<string, string> = {}) {
    mocks.payload.value = payload
    return handler(makeEvent(headers))
}

describe('Auth0 login account linking', () => {
    beforeEach(() => {
        mocks.users.length = 0
        mocks.verifyError.value = null
        vi.clearAllMocks()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('does not log in or bind an existing account when the Auth0 email is unverified', async () => {
        const victim: any = { id: 'victim', email: 'victim@example.com', emailVerified: true, role: 'USER' }
        mocks.users.push(victim)

        await loginWith({
            sub: 'auth0|attacker',
            email: 'victim@example.com',
            email_verified: false,
            name: 'attacker',
        })

        expect(victim.auth0Id).toBeUndefined()
        expect(mocks.setAuthSession).toHaveBeenCalledTimes(1)
        const session = (mocks.setAuthSession.mock.calls[0] as any[])[1]
        expect(session.id).not.toBe('victim')

        const created = mocks.users.find((user) => user.id === session.id)
        expect(created.email).toMatch(/@auth0\.local$/)
        expect(created.email).not.toBe('victim@example.com')
        expect(created.emailVerified).toBe(false)
    })

    it('binds an existing unlinked account only when both sides verified the email', async () => {
        const existing: any = { id: 'existing', email: 'user@example.com', emailVerified: true, role: 'USER' }
        mocks.users.push(existing)

        await loginWith({
            sub: 'auth0|provider-user',
            email: 'user@example.com',
            email_verified: true,
            name: 'User',
        })

        expect(existing.auth0Id).toBe('auth0|provider-user')
        expect(existing.emailVerified).toBe(true)
        expect((mocks.setAuthSession.mock.calls[0] as any[])[1].id).toBe('existing')
    })

    it('does not bind an existing local account whose email is not verified', async () => {
        const existing: any = { id: 'existing', email: 'user@example.com', emailVerified: false, role: 'USER' }
        mocks.users.push(existing)

        await expect(loginWith({
            sub: 'auth0|provider-user',
            email: 'user@example.com',
            email_verified: true,
            name: 'User',
        })).rejects.toMatchObject({ statusCode: 409 })

        expect(existing.auth0Id).toBeUndefined()
        expect(mocks.setAuthSession).not.toHaveBeenCalled()
    })

    it('rejects a verified email that is already bound to another Auth0 identity', async () => {
        mocks.users.push({
            id: 'other',
            email: 'user@example.com',
            auth0Id: 'auth0|other',
            emailVerified: true,
            role: 'USER',
        })

        await expect(loginWith({
            sub: 'auth0|provider-user',
            email: 'user@example.com',
            email_verified: true,
            name: 'User',
        })).rejects.toMatchObject({ statusCode: 409 })

        expect(mocks.setAuthSession).not.toHaveBeenCalled()
    })

    it('creates a verified account with the real email', async () => {
        await loginWith({
            sub: 'auth0|new-user',
            email: 'new@example.com',
            email_verified: true,
            name: 'New User',
        })

        const created = mocks.users[0]
        expect(created.email).toBe('new@example.com')
        expect(created.emailVerified).toBe(true)
        expect(created.initialEmail).toBe(false)
        expect(mocks.setAuthSession).toHaveBeenCalledTimes(1)
    })

    it('rejects a payload without sub', async () => {
        await expect(loginWith({
            email: 'new@example.com',
            email_verified: true,
            name: 'New User',
        })).rejects.toMatchObject({ statusCode: 401 })

        expect(mocks.setAuthSession).not.toHaveBeenCalled()
    })
    it('本地化第三方登录错误并携带稳定 code', async () => {
        mocks.users.push({
            id: 'other',
            email: 'user@example.com',
            auth0Id: 'auth0|other',
            emailVerified: true,
            role: 'USER',
        })
        await expect(loginWith({
            sub: 'auth0|provider-user',
            email: 'user@example.com',
            email_verified: true,
            name: 'User',
        }, { 'accept-language': 'en' })).rejects.toMatchObject({
            statusCode: 409,
            message: 'This email is already linked to another third-party account; please use the original sign-in method',
            data: { code: 'AUTH_EMAIL_ALREADY_BOUND' },
        })
        await expect(loginWith({
            sub: 'auth0|provider-user',
            email: 'user@example.com',
            email_verified: true,
            name: 'User',
        })).rejects.toMatchObject({
            statusCode: 409,
            message: '该邮箱已绑定其他第三方账号，请使用原登录方式',
            data: { code: 'AUTH_EMAIL_ALREADY_BOUND' },
        })

        mocks.users.length = 0
        mocks.users.push({ id: 'local', email: 'local@example.com', emailVerified: false, role: 'USER' })
        await expect(loginWith({
            sub: 'auth0|provider-user',
            email: 'local@example.com',
            email_verified: true,
            name: 'User',
        }, { cookie: 'afdian_locale=en' })).rejects.toMatchObject({
            statusCode: 409,
            message: expect.stringContaining('has not verified its email'),
            data: { code: 'AUTH_LOCAL_EMAIL_UNVERIFIED' },
        })

        mocks.users.length = 0
        await expect(loginWith({
            email: 'new@example.com',
            email_verified: true,
            name: 'New User',
        }, { 'accept-language': 'en' })).rejects.toMatchObject({
            statusCode: 401,
            message: 'Invalid Auth0 identity',
            data: { code: 'AUTH_INVALID_AUTH0_IDENTITY' },
        })
    })

    it('本地化封禁、校验缺失 token 与成功消息', async () => {
        mocks.users.push({ id: 'banned', auth0Id: 'auth0|banned', email: 'b@example.com', emailVerified: true, banned: true, role: 'USER' })
        await expect(loginWith({
            sub: 'auth0|banned',
            email: 'b@example.com',
            email_verified: true,
            name: 'Banned',
        }, { 'accept-language': 'en' })).rejects.toMatchObject({
            statusCode: 403,
            message: 'This account has been banned',
            data: { code: 'AUTH_ACCOUNT_BANNED' },
        })

        mocks.users.length = 0
        await expect(handler({
            body: { token: '' },
            node: { req: { headers: { 'accept-language': 'en' } } },
            headers: new Headers({ 'accept-language': 'en' }),
        } as any)).rejects.toMatchObject({
            statusCode: 400,
            message: 'Missing token',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR', issues: [expect.objectContaining({ message: 'Missing token' })] }),
        })

        mocks.users.length = 0
        const okEn = await loginWith({
            sub: 'auth0|new-user',
            email: 'new@example.com',
            email_verified: true,
            name: 'New User',
        }, { 'accept-language': 'en' })
        expect(okEn.statusCode).toBe(200)
        expect(okEn.message).toBe('Signed in successfully')
    })

    it('本地化无效 Auth0 token 错误且不泄露内部验证细节', async () => {
        mocks.verifyError.value = new Error('jwt expired secret-detail')
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        await expect(loginWith({
            sub: 'auth0|new-user',
            email: 'new@example.com',
            email_verified: true,
            name: 'New User',
        }, { 'accept-language': 'en' })).rejects.toMatchObject({
            statusCode: 401,
            message: 'Invalid Auth0 identity',
            data: { code: 'AUTH_INVALID_AUTH0_IDENTITY' },
        })
        mocks.verifyError.value = null
    })

})
