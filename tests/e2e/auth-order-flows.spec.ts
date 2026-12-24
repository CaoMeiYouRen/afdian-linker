// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryDb } from '../helpers/memory-db'

const mocks = vi.hoisted(() => ({
    db: { current: null as any },
    getSession: vi.fn(),
    clearAuthSession: vi.fn(),
    verifyApiKey: vi.fn(),
    generatePayUrl: vi.fn(async (order: any) => `https://pay.example/${order.customOrderId}`),
    ip: '10.0.1.1',
    apiKey: 'test-key',
    query: {} as Record<string, unknown>,
    ipCounter: 0,
}))

vi.mock('h3', () => ({
    defineEventHandler: <T>(handler: T) => handler,
    readBody: (event: { body?: unknown }) => event.body,
    getQuery: () => mocks.query,
    getHeader: (event: any, name: string) => event.headers?.get?.(name) ?? undefined,
    getRouterParam: (event: any, name: string) => event.params?.[name],
    createError: (input: { statusCode?: number, message?: string, data?: unknown }) => Object.assign(new Error(input.message), input),
    sendRedirect: (_event: unknown, location: string) => ({ redirect: location }),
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
    revokeUserSessions: vi.fn(),
    SESSION_KEY: 'auth_session',
}))

vi.mock('@/server/utils/auth', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/server/utils/auth')>()
    return {
        ...actual,
        verifyApiKey: mocks.verifyApiKey,
    }
})

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => mocks.db.current.dataSource,
}))

vi.mock('@/server/utils/channels', () => ({
    paymentChannels: new Proxy({}, {
        get: (_target, key) => key === 'afdian' ? { generatePayUrl: mocks.generatePayUrl } : undefined,
    }),
}))

vi.mock('@/server/entities/order', () => ({
    Order: class Order {},
    OrderStatus: { PENDING: 'PENDING', PAID: 'PAID', FAILED: 'FAILED', EXPIRED: 'EXPIRED' },
}))

vi.mock('@/server/entities/plan', () => ({
    Plan: class Plan {},
}))

vi.mock('@/server/entities/user', () => ({
    User: class User {},
    UserRole: { USER: 'USER', ADMIN: 'ADMIN' },
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('readBody', (event: { body?: unknown }) => event.body)
vi.stubGlobal('getQuery', () => mocks.query)
vi.stubGlobal('getHeader', (event: any, name: string) => {
    if (String(name).toLowerCase() === 'x-api-key') {
        return mocks.apiKey
    }
    return event.headers?.get?.(name) ?? undefined
})
vi.stubGlobal('getRouterParam', (event: any, name: string) => event.params?.[name])
vi.stubGlobal('sendRedirect', (_event: unknown, location: string) => ({ redirect: location }))
vi.stubGlobal('getRequestIP', () => mocks.ip)
const { requireAdmin: realRequireAdmin } = await import('@/server/utils/auth')
vi.stubGlobal('requireAdmin', realRequireAdmin)

const { default: sameOriginMiddleware } = await import('@/server/middleware/1-same-origin')
const { default: authMiddleware } = await import('@/server/middleware/auth')
const { default: limitMiddleware } = await import('@/server/middleware/0-limit')
const { default: orderCreateHandler } = await import('@/server/api/orders/create.post')
const { default: ordersListHandler } = await import('@/server/api/orders/index.get')
const { default: orderDetailHandler } = await import('@/server/api/orders/[id].get')
const { default: adminOrdersHandler } = await import('@/server/api/admin/orders.get')
const { default: publicOrdersHandler } = await import('@/server/api/public/orders/index.get')
const { default: publicOrderDetailHandler } = await import('@/server/api/public/orders/[id].get')

const PLAN_ID = '11111111-1111-4111-8111-111111111111'

function makeEvent(options: { path: string, method?: string, headers?: Record<string, string>, body?: unknown, query?: Record<string, unknown>, params?: Record<string, string> }) {
    const headers = { 'sec-fetch-site': 'same-origin', ...options.headers }
    const responseHeaders = new Map<string, string | string[]>()
    return {
        path: options.path,
        method: options.method || 'GET',
        body: options.body,
        query: options.query || {},
        params: options.params || {},
        context: {},
        node: {
            req: { url: options.path, headers },
            res: {
                setHeader: vi.fn((key: string, value: string | string[]) => responseHeaders.set(key, value)),
                getHeader: vi.fn((key: string) => responseHeaders.get(key)),
            },
        },
        headers: new Headers(headers),
    } as any
}

async function runPipeline(event: any, handler: (event: any) => any) {
    await limitMiddleware(event)
    await sameOriginMiddleware(event)
    const redirect: any = await authMiddleware(event)
    if (redirect) {
        return redirect
    }
    return handler(event)
}

describe('认证/订单关键 E2E 流程（中间件→假 DB→路由）', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.stubEnv('REDIS_URL', '')
        mocks.ipCounter += 1
        mocks.ip = `10.0.1.${mocks.ipCounter}`
        mocks.apiKey = 'test-key'
        mocks.db.current = createMemoryDb({
            users: [
                { id: 'user-a', username: 'a', nickname: 'A', email: 'a@example.com', role: 'USER', banned: false },
                { id: 'user-b', username: 'b', nickname: 'B', email: 'b@example.com', role: 'USER', banned: false },
                { id: 'admin-1', username: 'admin', nickname: 'Admin', email: 'admin@example.com', role: 'ADMIN', banned: false },
                { id: 'banned-1', username: 'banned', nickname: 'Banned', email: 'banned@example.com', role: 'USER', banned: true },
            ],
            plans: [{
                id: PLAN_ID,
                paymentChannel: 'afdian',
                channelPlanId: 'cp-1',
                title: 'Monthly',
                amount: '10.00',
                currency: 'CNY',
                productType: 0,
                month: 3,
                enabled: true,
            }],
            orders: [
                { id: 'order-b', paymentChannel: 'afdian', customOrderId: 'custom-b', status: 'PAID', amount: '10.00', currency: 'CNY', userId: 'user-b', planId: PLAN_ID, rawData: { address_person: 'B 的地址' }, createdAt: new Date('2026-01-02T00:00:00Z') },
            ],
        })
        mocks.query = {}
        mocks.getSession.mockImplementation(async (event: any) => {
            const cookie = event.node?.req?.headers?.cookie || ''
            const match = cookie.match(/(?:^|;\s*)afdian_session=([^;]+)/)
            const user = match ? mocks.db.current.state.users.get(match[1]) : null
            return user ? { session: { id: `sess-${user.id}` }, user } : null
        })
        mocks.clearAuthSession.mockResolvedValue(undefined)
        mocks.verifyApiKey.mockImplementation(async (key: string) => key === 'test-key')
    })

    it('未登录/封禁/跨站/非管理员请求在中间件层按语言拒绝或重定向', async () => {
        await expect(runPipeline(
            makeEvent({ path: '/api/orders', headers: { 'accept-language': 'en' } }),
            ordersListHandler,
        )).rejects.toMatchObject({
            statusCode: 401,
            message: 'Please sign in first',
            data: { code: 'AUTH_NEED_LOGIN' },
        })
        await expect(runPipeline(makeEvent({ path: '/en/orders' }), ordersListHandler))
            .resolves.toMatchObject({ redirect: '/en/login' })

        await expect(runPipeline(
            makeEvent({
                path: '/api/orders/create',
                method: 'POST',
                headers: { cookie: 'afdian_session=user-a', 'sec-fetch-site': 'cross-site', 'accept-language': 'en' },
                body: { planId: PLAN_ID },
            }),
            orderCreateHandler,
        )).rejects.toMatchObject({
            statusCode: 403,
            message: 'Cross-site request rejected',
            data: { code: 'REQUEST_CROSS_SITE_REJECTED' },
        })
        expect(mocks.db.current.state.orders.has('order-b')).toBe(true)
        expect(mocks.db.current.state.orders.size).toBe(1)

        await expect(runPipeline(
            makeEvent({ path: '/api/orders', headers: { cookie: 'afdian_session=banned-1', 'accept-language': 'en' } }),
            ordersListHandler,
        )).rejects.toMatchObject({
            statusCode: 403,
            message: 'This account has been banned',
            data: { code: 'AUTH_ACCOUNT_BANNED' },
        })
        expect(mocks.clearAuthSession).toHaveBeenCalled()
        await expect(runPipeline(mmEvent('/en/orders', { cookie: 'afdian_session=banned-1' }), ordersListHandler))
            .resolves.toMatchObject({ redirect: '/en/login?error=account_banned' })

        await expect(runPipeline(
            makeEvent({ path: '/api/admin/orders', headers: { cookie: 'afdian_session=user-a', 'accept-language': 'en' } }),
            adminOrdersHandler,
        )).rejects.toMatchObject({
            statusCode: 403,
            message: 'Administrator permission required',
            data: { code: 'AUTH_FORBIDDEN_ADMIN' },
        })

        mocks.query = {}
        for (let index = 0; index < 10; index += 1) {
            await expect(limitMiddleware(makeEvent({ path: '/api/auth/login', method: 'POST' }))).resolves.toBeUndefined()
        }
        await expect(limitMiddleware(makeEvent({
            path: '/api/auth/login',
            method: 'POST',
            headers: { 'accept-language': 'en' },
        }))).rejects.toMatchObject({
            statusCode: 429,
            message: 'Too many requests, please try again later',
            data: { code: 'RATE_LIMITED' },
        })
    })

    it('已登录用户下单/查询隔离/管理员跨用户/公共 API 白名单全链路', async () => {
        mocks.query = {}
        const createEvent = makeEvent({
            path: '/api/orders/create',
            method: 'POST',
            headers: { cookie: 'afdian_session=user-a' },
            body: { planId: PLAN_ID, amount: 0.01, month: 99, channel: 'evil' },
        })
        const created: any = await runPipeline(createEvent, orderCreateHandler)
        expect(created.statusCode).toBe(200)
        expect(createEvent.context.auth).toMatchObject({ id: 'user-a', role: 'USER' })
        const orderA = [...mocks.db.current.state.orders.values()].find((order: any) => order.userId === 'user-a')
        expect(orderA).toMatchObject({ amount: '10.00', paymentChannel: 'afdian', planId: PLAN_ID, status: 'PENDING' })

        mocks.query = { userId: 'user-b', page: '1' }
        const list: any = await runPipeline(
            makeEvent({ path: '/api/orders', headers: { cookie: 'afdian_session=user-a' } }),
            ordersListHandler,
        )
        expect(list.data.items.map((item: any) => item.id)).toEqual([orderA.id])

        const detailOwn: any = await runPipeline(
            makeEvent({ path: `/api/orders/${orderA.id}`, params: { id: orderA.id }, headers: { cookie: 'afdian_session=user-a' } }),
            orderDetailHandler,
        )
        expect(detailOwn.data.order.id).toBe(orderA.id)

        await expect(runPipeline(
            makeEvent({ path: '/api/orders/order-b', params: { id: 'order-b' }, headers: { cookie: 'afdian_session=user-a', 'accept-language': 'en' } }),
            orderDetailHandler,
        )).rejects.toMatchObject({ statusCode: 404, message: 'Order not found', data: { code: 'ORDER_NOT_FOUND' } })

        const adminDetail: any = await runPipeline(
            makeEvent({ path: '/api/orders/order-b', params: { id: 'order-b' }, headers: { cookie: 'afdian_session=admin-1' } }),
            orderDetailHandler,
        )
        expect(adminDetail.data.order.id).toBe('order-b')

        mocks.query = { page: '1', perPage: '20' }
        const adminList: any = await runPipeline(
            makeEvent({ path: '/api/admin/orders', headers: { cookie: 'afdian_session=admin-1' } }),
            adminOrdersHandler,
        )
        expect(adminList.data.pagination.totalItems).toBe(2)
        expect(adminList.data.items.every((item: any) => !('password' in (item.user || {})))).toBe(true)

        const publicList: any = await runPipeline(
            makeEvent({ path: '/api/public/orders', query: { page: '1', perPage: '20' } }),
            publicOrdersHandler,
        )
        expect(publicList.statusCode).toBe(200)
        expect(JSON.stringify(publicList.data)).not.toContain('B 的地址')
        expect(publicList.data.items.every((item: any) => !('rawData' in item) && !('userId' in item))).toBe(true)

        mocks.apiKey = 'bad-key'
        await expect(runPipeline(
            makeEvent({ path: '/api/public/orders', headers: { 'accept-language': 'en' } }),
            publicOrdersHandler,
        )).rejects.toMatchObject({ statusCode: 401, message: 'Invalid API key', data: { code: 'PUBLIC_INVALID_API_KEY' } })

        mocks.apiKey = 'test-key'
        const publicDetail: any = await runPipeline(
            makeEvent({ path: '/api/public/orders/custom-b', params: { id: 'custom-b' } }),
            publicOrderDetailHandler,
        )
        expect(publicDetail.data.order.id).toBe('order-b')
        expect(publicDetail.data.order).not.toHaveProperty('rawData')
    })

    afterEach(() => {
        vi.unstubAllEnvs()
    })
})

function mmEvent(path: string, headers: Record<string, string>) {
    return makeEvent({ path, headers })
}
