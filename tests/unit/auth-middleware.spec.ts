// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
    getSession: vi.fn(),
    clearAuthSession: vi.fn(),
}))

vi.mock('@/server/utils/auth-session', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/server/utils/auth-session')>()
    return {
        ...actual,
        getBetterAuthSession: mocks.getSession,
    }
})

vi.mock('@/server/utils/session', () => ({
    clearAuthSession: mocks.clearAuthSession,
}))

vi.mock('h3', () => ({
    defineEventHandler: <T>(handler: T) => handler,
    createError: (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input),
    sendRedirect: (_event: unknown, location: string) => ({ redirect: location }),
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('createError', (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input))
vi.stubGlobal('sendRedirect', (_event: unknown, location: string) => ({ redirect: location }))
vi.stubGlobal('useRuntimeConfig', () => ({ apiKeys: 'key-a,key-b' }))

const { default: authMiddleware } = await import('@/server/middleware/auth')
const { default: sameOriginMiddleware } = await import('@/server/middleware/1-same-origin')
const { requireAdmin, requireAuth } = await import('@/server/utils/auth')

function makeEvent(path: string, headers: Record<string, string | string[]> = {}) {
    return {
        path,
        method: 'POST',
        node: {
            req: { url: path, headers },
            res: { setHeader: vi.fn(), getHeader: vi.fn() },
        },
        context: {},
    } as any
}

describe('auth middleware 与权限状态校验', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
        vi.stubGlobal('createError', (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input))
        vi.stubGlobal('sendRedirect', (_event: unknown, location: string) => ({ redirect: location }))
        vi.stubGlobal('useRuntimeConfig', () => ({ apiKeys: 'key-a,key-b' }))
    })

    it('未登录 API 返回 401，页面重定向登录', async () => {
        mocks.getSession.mockResolvedValue(null)
        await expect(authMiddleware(makeEvent('/api/orders'))).rejects.toMatchObject({ statusCode: 401 })
        const redirect = await authMiddleware(makeEvent('/orders'))
        expect(redirect).toMatchObject({ redirect: '/login' })
    })

    it('登录用户写入上下文并按当前数据库角色判断管理员权限', async () => {
        mocks.getSession.mockResolvedValue({
            session: { id: 's1' },
            user: { id: 'u1', role: 'USER', email: 'u@example.com', emailVerified: true, banned: false },
        })
        const event = makeEvent('/api/admin/orders')
        await expect(authMiddleware(event)).rejects.toMatchObject({ statusCode: 403 })
        const okEvent = makeEvent('/api/orders')
        await authMiddleware(okEvent)
        expect(okEvent.context.auth).toMatchObject({ id: 'u1', role: 'USER' })

        const adminEvent = makeEvent('/api/orders')
        adminEvent.context.auth = undefined
        mocks.getSession.mockResolvedValue({
            session: { id: 's2' },
            user: { id: 'a1', role: 'ADMIN', banned: false },
        })
        await authMiddleware(adminEvent)
        expect(adminEvent.context.auth).toMatchObject({ id: 'a1', role: 'ADMIN' })
        await expect(requireAdmin(adminEvent)).resolves.toMatchObject({ role: 'ADMIN' })
    })

    it('locale 前缀路由正确放行公共页并保护管理员页', async () => {
        mocks.getSession.mockResolvedValue(null)
        await authMiddleware(makeEvent('/en/login'))
        await authMiddleware(makeEvent('/en/about'))
        const redirect = await authMiddleware(makeEvent('/en/orders'))
        expect(redirect).toMatchObject({ redirect: '/en/login' })
        mocks.getSession.mockResolvedValue({
            session: { id: 's-en' },
            user: { id: 'u-en', role: 'USER', banned: false },
        })
        await expect(authMiddleware(makeEvent('/en/admin/orders'))).rejects.toMatchObject({ statusCode: 403 })
    })

    it('封禁用户被清理会话并拒绝访问', async () => {
        mocks.getSession.mockResolvedValue({
            session: { id: 's3' },
            user: { id: 'b1', role: 'USER', banned: true, banReason: 'abuse', banExpires: null },
        })
        await expect(authMiddleware(makeEvent('/api/orders'))).rejects.toMatchObject({ statusCode: 403, message: '账号已被封禁' })
        expect(mocks.clearAuthSession).toHaveBeenCalled()

        const page = await authMiddleware(makeEvent('/orders'))
        expect(page).toMatchObject({ redirect: '/login?error=account_banned' })
    })

    it('所有 API 写请求统一校验同源，GET 与无 Origin 外部客户端放行', () => {
        expect(() => sameOriginMiddleware({ ...makeEvent('/api/orders/create'), method: 'POST' })).not.toThrow()
        expect(() => sameOriginMiddleware({
            ...makeEvent('/api/orders/create', { 'sec-fetch-site': 'cross-site' }),
            method: 'POST',
        })).toThrow('跨站请求已被拒绝')
        expect(() => sameOriginMiddleware({
            ...makeEvent('/api/orders', { 'sec-fetch-site': 'cross-site' }),
            method: 'GET',
        })).not.toThrow()
    })
    it('requireAuth/requireAdmin 错误按请求语言本地化并携带稳定 code', async () => {
        const zhEvent = makeEvent('/api/orders')
        zhEvent.context.auth = null
        mocks.getSession.mockResolvedValue(null)
        await expect(requireAuth(zhEvent)).rejects.toMatchObject({
            statusCode: 401,
            message: '请先登录',
            data: { code: 'AUTH_NEED_LOGIN' },
        })
        const enEvent = makeEvent('/api/orders', { 'accept-language': 'en' })
        enEvent.context.auth = null
        await expect(requireAuth(enEvent)).rejects.toMatchObject({
            statusCode: 401,
            message: 'Please sign in first',
            data: { code: 'AUTH_NEED_LOGIN' },
        })

        const bannedEvent = makeEvent('/api/orders', { 'accept-language': 'en' })
        bannedEvent.context.auth = { id: 'b1', role: 'USER', banned: true }
        await expect(requireAuth(bannedEvent)).rejects.toMatchObject({
            statusCode: 403,
            message: 'This account has been banned',
            data: { code: 'AUTH_ACCOUNT_BANNED' },
        })

        const userEvent = makeEvent('/api/admin/orders', { 'accept-language': 'en' })
        userEvent.context.auth = { id: 'u1', role: 'USER', banned: false }
        await expect(requireAdmin(userEvent)).rejects.toMatchObject({
            statusCode: 403,
            message: 'Administrator permission required',
            data: { code: 'AUTH_FORBIDDEN_ADMIN' },
        })
    })

    it('认证中间件错误按请求语言本地化并携带稳定 code', async () => {
        mocks.getSession.mockResolvedValue(null)
        await expect(authMiddleware(makeEvent('/api/orders', { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Please sign in first',
            data: { code: 'AUTH_NEED_LOGIN' },
        })
        await expect(authMiddleware(makeEvent('/api/orders'))).rejects.toMatchObject({
            statusCode: 401,
            message: '请先登录',
            data: { code: 'AUTH_NEED_LOGIN' },
        })

        mocks.getSession.mockResolvedValue({
            session: { id: 's4' },
            user: { id: 'b2', role: 'USER', banned: true },
        })
        await expect(authMiddleware(makeEvent('/api/orders', { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 403,
            message: 'This account has been banned',
            data: { code: 'AUTH_ACCOUNT_BANNED' },
        })

        mocks.getSession.mockResolvedValue({
            session: { id: 's5' },
            user: { id: 'u5', role: 'USER', banned: false },
        })
        await expect(authMiddleware(makeEvent('/api/admin/orders', { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 403,
            message: 'Administrator permission required',
            data: { code: 'AUTH_FORBIDDEN_ADMIN' },
        })
    })

})
