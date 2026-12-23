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
    createError: (input: { statusCode?: number, message?: string, data?: unknown }) => Object.assign(new Error(input.message), input),
    sendRedirect: (_event: unknown, location: string) => ({ redirect: location }),
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('createError', (input: { statusCode?: number, message?: string, data?: unknown }) => Object.assign(new Error(input.message), input))
vi.stubGlobal('sendRedirect', (_event: unknown, location: string) => ({ redirect: location }))
vi.stubGlobal('useRuntimeConfig', () => ({ apiKeys: 'key-a,key-b' }))

const { default: authMiddleware } = await import('@/server/middleware/auth')

function makeEvent(url: string, headers: Record<string, string> = {}, pathOverride?: string) {
    const pathname = url.split('?', 1)[0]
    return {
        path: pathOverride ?? pathname,
        method: 'GET',
        node: {
            req: { url, headers },
            res: { setHeader: vi.fn(), getHeader: vi.fn() },
        },
        context: {},
    } as any
}

describe('i18n 路由与语言检测 E2E', () => {
    const originalI18nEnabled = process.env.NUXT_PUBLIC_I18N_ENABLED

    beforeEach(() => {
        vi.clearAllMocks()
        delete process.env.NUXT_PUBLIC_I18N_ENABLED
        mocks.getSession.mockResolvedValue(null)
    })

    afterEach(() => {
        if (originalI18nEnabled === undefined) {
            delete process.env.NUXT_PUBLIC_I18N_ENABLED
        } else {
            process.env.NUXT_PUBLIC_I18N_ENABLED = originalI18nEnabled
        }
    })

    it('根路径按 Accept-Language 跳转 /en 并保留 query，cookie 优先阻止跳转', async () => {
        await expect(authMiddleware(makeEvent('/?ref=home', { 'accept-language': 'en-US,en;q=0.9' })))
            .resolves.toMatchObject({ redirect: '/en?ref=home' })
        await expect(authMiddleware(makeEvent('/', { 'accept-language': 'zh-CN,zh;q=0.9' })))
            .resolves.toBeUndefined()
        await expect(authMiddleware(makeEvent('/', {
            'accept-language': 'en-US',
            cookie: 'afdian_locale=zh-CN',
        }))).resolves.toBeUndefined()
        await expect(authMiddleware(makeEvent('/', {
            'accept-language': 'zh-CN',
            cookie: 'afdian_locale=en',
        }))).resolves.toBeUndefined()
    })

    it('locale 前缀下公共页放行、受保护页跳转对应语言登录页、管理员页校验权限', async () => {
        await expect(authMiddleware(makeEvent('/en/login'))).resolves.toBeUndefined()
        await expect(authMiddleware(makeEvent('/en/about'))).resolves.toBeUndefined()
        await expect(authMiddleware(makeEvent('/en/api/auth/login'))).resolves.toBeUndefined()
        await expect(authMiddleware(makeEvent('/_i18n/zh-CN.json'))).resolves.toBeUndefined()
        await expect(authMiddleware(makeEvent('/en/orders?page=2')))
            .resolves.toMatchObject({ redirect: '/en/login' })

        mocks.getSession.mockResolvedValue({
            session: { id: 's-user' },
            user: { id: 'u1', role: 'USER', banned: false },
        })
        await expect(authMiddleware(makeEvent('/en/admin/orders', { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 403,
            message: 'Administrator permission required',
            data: { code: 'AUTH_FORBIDDEN_ADMIN' },
        })
    })

    it('NUXT_PUBLIC_I18N_ENABLED=false 时剥离 locale 前缀并保留 query', async () => {
        process.env.NUXT_PUBLIC_I18N_ENABLED = 'false'
        await expect(authMiddleware(makeEvent('/en/orders?page=2')))
            .resolves.toMatchObject({ redirect: '/orders?page=2' })
        await expect(authMiddleware(makeEvent('/en?ref=1')))
            .resolves.toMatchObject({ redirect: '/?ref=1' })
        await expect(authMiddleware(makeEvent('/orders'))).resolves.toMatchObject({ redirect: '/login' })
    })

    it('封禁用户页面跳转保留当前语言前缀', async () => {
        mocks.getSession.mockResolvedValue({
            session: { id: 's-banned' },
            user: { id: 'b1', role: 'USER', banned: true },
        })
        await expect(authMiddleware(makeEvent('/en/orders')))
            .resolves.toMatchObject({ redirect: '/en/login?error=account_banned' })
        expect(mocks.clearAuthSession).toHaveBeenCalled()
    })
})
