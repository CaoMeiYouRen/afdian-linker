// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { callWithNuxt } from 'nuxt/app'
import { createMemoryDb } from '../helpers/memory-db'

const mocks = vi.hoisted(() => ({
    db: { current: null as any },
    requireAuth: vi.fn(),
    requireAdmin: vi.fn(),
    verifyApiKey: vi.fn(),
    push: vi.fn(async () => undefined),
    audit: vi.fn(async () => undefined),
    generatePayUrl: vi.fn(async (order: any) => `https://pay.example/${order.customOrderId}`),
    queryOrder: vi.fn(),
    runtime: { current: { apiKeys: 'test-key', webhookToken: 'secret-token' } as { apiKeys: string, webhookToken?: string } },
    apiKey: 'test-key',
    contentLength: '',
    rawBody: '',
    query: {} as Record<string, unknown>,
    routerParam: undefined as string | undefined,
}))

vi.mock('h3', () => ({
    defineEventHandler: <T>(handler: T) => handler,
    readBody: (event: { body?: unknown }) => event.body,
    getQuery: () => mocks.query,
    getHeader: (_event: unknown, name: string) => {
        if (String(name).toLowerCase() === 'x-api-key') {
            return mocks.apiKey
        }
        if (String(name).toLowerCase() === 'content-length') {
            return mocks.contentLength
        }
        return undefined
    },
    getRouterParam: () => mocks.routerParam,
    createError: (input: { statusCode?: number, message?: string, data?: unknown }) => Object.assign(new Error(input.message), input),
}))

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => mocks.db.current.dataSource,
}))

vi.mock('@/server/utils/auth', () => ({
    requireAuth: mocks.requireAuth,
    requireAdmin: mocks.requireAdmin,
    verifyApiKey: mocks.verifyApiKey,
}))

vi.mock('@/server/utils/channels', () => ({
    paymentChannels: new Proxy({}, {
        get: (_target, key) => key === 'afdian' ? { generatePayUrl: mocks.generatePayUrl } : undefined,
    }),
}))

vi.mock('@/server/utils/push', () => ({
    batchPushAllInOne: mocks.push,
}))

vi.mock('@/server/utils/audit', () => ({
    recordAuditLog: mocks.audit,
}))

vi.mock('@/server/utils/afdian', () => ({
    useAfdian: () => ({ client: { queryOrder: mocks.queryOrder } }),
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

vi.mock('@/server/entities/webhook-log', () => ({
    WebhookLog: class WebhookLog {},
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('readBody', (event: { body?: unknown }) => event.body)
vi.stubGlobal('getQuery', () => mocks.query)
vi.stubGlobal('getHeader', (_event: unknown, name: string) => {
    if (String(name).toLowerCase() === 'x-api-key') {
        return mocks.apiKey
    }
    if (String(name).toLowerCase() === 'content-length') {
        return mocks.contentLength
    }
    return undefined
})
vi.stubGlobal('getRouterParam', () => mocks.routerParam)
vi.stubGlobal('readRawBody', async () => mocks.rawBody)
vi.stubGlobal('requireAdmin', (event: any) => mocks.requireAdmin(event))
vi.stubGlobal('useRuntimeConfig', () => mocks.runtime.current)

const { default: orderCreateHandler } = await import('@/server/api/orders/create.post')
const { default: orderDetailHandler } = await import('@/server/api/orders/[id].get')
const { default: ordersListHandler } = await import('@/server/api/orders/index.get')
const { default: adminOrdersHandler } = await import('@/server/api/admin/orders.get')
const { default: adminExpireHandler } = await import('@/server/api/admin/orders/expire.post')
const { default: publicOrderDetailHandler } = await import('@/server/api/public/orders/[id].get')
const { default: publicOrdersHandler } = await import('@/server/api/public/orders/index.get')
const { default: webhookHandler } = await import('@/server/api/afdian/webhook.post')
const { default: syncHandler } = await import('@/server/api/afdian/sync.post')

const PLAN_A = '11111111-1111-4111-8111-111111111111'
const PLAN_DISABLED = '22222222-2222-4222-8222-222222222222'
const PLAN_CHANNEL = '33333333-3333-4333-8333-333333333333'

function makePlan(overrides: Record<string, any> = {}) {
    return {
        id: PLAN_A,
        paymentChannel: 'afdian',
        channelPlanId: 'cp-1',
        title: 'Monthly',
        amount: '10.00',
        currency: 'CNY',
        productType: 0,
        month: 3,
        enabled: true,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
        ...overrides,
    }
}

function makeOrder(overrides: Record<string, any> = {}) {
    return {
        id: 'order-a',
        paymentChannel: 'afdian',
        channelOrderId: 'channel-a',
        customOrderId: 'custom-a',
        status: 'PAID',
        amount: '10.00',
        currency: 'CNY',
        userId: 'user-a',
        planId: PLAN_A,
        rawData: { address_person: '敏感收件人', address_phone: '13800000000' },
        metaData: { user_name: '敏感用户' },
        createdAt: new Date('2026-01-02T00:00:00Z'),
        updatedAt: new Date('2026-01-03T00:00:00Z'),
        ...overrides,
    }
}

function makeEvent(options: { body?: unknown, headers?: Record<string, string>, auth?: any, query?: Record<string, unknown>, params?: Record<string, string> } = {}) {
    const headers = { 'sec-fetch-site': 'same-origin', ...options.headers }
    const responseHeaders = new Map<string, string | string[]>()
    return {
        body: options.body,
        query: options.query || {},
        params: options.params || {},
        context: { auth: options.auth },
        node: {
            req: { headers, url: '/api/test' },
            res: {
                setHeader: vi.fn((key: string, value: string | string[]) => responseHeaders.set(key, value)),
                getHeader: vi.fn((key: string) => responseHeaders.get(key)),
            },
        },
        headers: new Headers(headers),
    } as any
}

const fakeNuxt = {
    _id: 'nuxt-app',
    get $config() {
        return mocks.runtime.current
    },
    vueApp: { runWithContext: (fn: () => unknown) => fn() },
} as any

function runWebhook(event: any) {
    return callWithNuxt(fakeNuxt, () => webhookHandler(event)) as any
}

describe('订单/方案/公共/后台/Webhook 集成流程', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.db.current = createMemoryDb({
            users: [
                { id: 'user-a', username: 'a', nickname: 'A', email: 'a@example.com', password: 'secret-a', initialPassword: true, initialEmail: true, role: 'USER' },
                { id: 'user-b', username: 'b', nickname: 'B', email: 'b@example.com', password: 'secret-b', role: 'USER' },
                { id: 'admin-1', username: 'admin', nickname: 'Admin', email: 'admin@example.com', role: 'ADMIN' },
            ],
            plans: [
                makePlan(),
                makePlan({ id: PLAN_DISABLED, enabled: false }),
                makePlan({ id: PLAN_CHANNEL, paymentChannel: 'unknown' }),
            ],
        })
        mocks.requireAuth.mockImplementation(async (event: any) => {
            if (!event.context?.auth) {
                throw Object.assign(new Error('Please sign in first'), { statusCode: 401, data: { code: 'AUTH_NEED_LOGIN' } })
            }
            return event.context.auth
        })
        mocks.requireAdmin.mockImplementation(async (event: any) => {
            const auth = await mocks.requireAuth(event)
            if (auth.role !== 'ADMIN') {
                throw Object.assign(new Error('Administrator permission required'), { statusCode: 403, data: { code: 'AUTH_FORBIDDEN_ADMIN' } })
            }
            return auth
        })
        mocks.verifyApiKey.mockImplementation(async (key: string) => key === 'test-key')
        mocks.runtime.current = { apiKeys: 'test-key', webhookToken: 'secret-token' }
        mocks.apiKey = 'test-key'
        mocks.contentLength = ''
        mocks.rawBody = ''
        mocks.query = {}
        mocks.routerParam = undefined
    })

    it('创建订单忽略客户端篡改、拒绝跨站与非法方案/渠道且不落库', async () => {
        const event = makeEvent({
            auth: { id: 'user-a', role: 'USER' },
            body: {
                planId: PLAN_A,
                amount: 0.01,
                email: 'forged@example.com',
                remark: 'hello',
            },
        })
        const result: any = await orderCreateHandler(event)
        expect(result.statusCode).toBe(200)
        expect(result.data.paymentUrl).toContain('https://pay.example/')
        const saved = [...mocks.db.current.state.orders.values()][0]
        expect(saved).toMatchObject({
            userId: 'user-a',
            planId: PLAN_A,
            paymentChannel: 'afdian',
            amount: '10.00',
            currency: 'CNY',
            status: 'PENDING',
            metaData: { month: 3, remark: 'hello', plan_id: 'cp-1', product_type: 0 },
        })
        expect(mocks.generatePayUrl).toHaveBeenCalledTimes(1)

        const before = mocks.db.current.state.orders.size
        await expect(orderCreateHandler(makeEvent({ auth: { id: 'user-a', role: 'USER' }, body: { planId: PLAN_DISABLED } })))
            .rejects.toMatchObject({ statusCode: 400 })
        await expect(orderCreateHandler(makeEvent({ auth: { id: 'user-a', role: 'USER' }, body: { planId: PLAN_CHANNEL } })))
            .rejects.toMatchObject({ statusCode: 400 })
        await expect(orderCreateHandler(makeEvent({ auth: { id: 'user-a', role: 'USER' }, body: { planId: 'bad-id' } })))
            .rejects.toMatchObject({ statusCode: 400 })
        await expect(orderCreateHandler(makeEvent({
            auth: { id: 'user-a', role: 'USER' },
            body: { planId: PLAN_A },
            headers: { 'sec-fetch-site': 'cross-site', 'accept-language': 'en' },
        }))).rejects.toMatchObject({ statusCode: 403, message: 'Cross-site request rejected', data: { code: 'REQUEST_CROSS_SITE_REJECTED' } })
        expect(mocks.db.current.state.orders.size).toBe(before)

        await expect(orderCreateHandler(makeEvent({ body: { planId: PLAN_A } }))).rejects.toMatchObject({ statusCode: 401 })
    })

    it('订单列表/详情按用户隔离，管理员可跨用户查看且用户字段脱敏', async () => {
        mocks.db.current.orderRepo.save(makeOrder())
        mocks.db.current.orderRepo.save(makeOrder({ id: 'order-b', userId: 'user-b', customOrderId: 'custom-b', channelOrderId: 'channel-b' }))

        mocks.query = { userId: 'user-b', page: '1' }
        const list: any = await ordersListHandler(makeEvent({ auth: { id: 'user-a', role: 'USER' } }))
        expect(list.data.items.map((item: any) => item.id)).toEqual(['order-a'])
        expect(list.data.pagination.totalItems).toBe(1)

        mocks.routerParam = 'order-a'
        const own: any = await orderDetailHandler(makeEvent({ auth: { id: 'user-a', role: 'USER' } }))
        expect(own.statusCode).toBe(200)
        expect(own.data.order.plan).toMatchObject({ id: PLAN_A, title: 'Monthly' })

        mocks.routerParam = 'order-b'
        await expect(orderDetailHandler(makeEvent({ auth: { id: 'user-a', role: 'USER' }, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 404,
            message: 'Order not found',
            data: { code: 'ORDER_NOT_FOUND' },
        })
        const adminDetail: any = await orderDetailHandler(makeEvent({ auth: { id: 'admin-1', role: 'ADMIN' } }))
        expect(adminDetail.data.order.id).toBe('order-b')

        mocks.query = { page: '1', perPage: '20' }
        const adminList: any = await adminOrdersHandler(makeEvent({ auth: { id: 'admin-1', role: 'ADMIN' } }))
        expect(adminList.data.pagination.totalItems).toBe(2)
        for (const item of adminList.data.items) {
            expect(item.user).toBeTruthy()
            expect(item.user).not.toHaveProperty('password')
            expect(item.user).not.toHaveProperty('initialPassword')
            expect(item.user).not.toHaveProperty('initialEmail')
        }
        await expect(adminOrdersHandler(makeEvent({ auth: { id: 'user-a', role: 'USER' } }))).rejects.toMatchObject({ statusCode: 403 })
    })

    it('公共订单 API 校验 API Key、白名单字段并隐藏 PII', async () => {
        mocks.db.current.orderRepo.save(makeOrder())
        mocks.query = { page: '1', perPage: '20' }
        const list: any = await publicOrdersHandler(makeEvent())
        expect(list.statusCode).toBe(200)
        expect(list.data.items).toHaveLength(1)
        expect(list.data.items[0]).toEqual(expect.objectContaining({ id: 'order-a', customOrderId: 'custom-a', amount: 10 }))
        expect(list.data.items[0]).not.toHaveProperty('rawData')
        expect(list.data.items[0]).not.toHaveProperty('metaData')
        expect(list.data.items[0]).not.toHaveProperty('userId')

        mocks.routerParam = 'custom-a'
        const detail: any = await publicOrderDetailHandler(makeEvent())
        expect(detail.data.order.id).toBe('order-a')
        expect(JSON.stringify(detail.data)).not.toContain('敏感收件人')

        mocks.apiKey = 'bad-key'
        await expect(publicOrdersHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Invalid API key',
            data: { code: 'PUBLIC_INVALID_API_KEY' },
        })
        await expect(publicOrderDetailHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Invalid API key',
        })
        mocks.apiKey = 'test-key'
        mocks.routerParam = 'missing-order'
        await expect(publicOrderDetailHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 404,
            message: 'Order not found',
            data: { code: 'ORDER_NOT_FOUND' },
        })
    })

    it('管理员超时订单处理只过期超时的待支付订单并返回本地化消息', async () => {
        const old = new Date(Date.now() - 3 * 60 * 60 * 1000)
        const recent = new Date(Date.now() - 10 * 60 * 1000)
        mocks.db.current.orderRepo.save(makeOrder({ id: 'old-pending', status: 'PENDING', createdAt: old }))
        mocks.db.current.orderRepo.save(makeOrder({ id: 'recent-pending', status: 'PENDING', createdAt: recent }))
        mocks.db.current.orderRepo.save(makeOrder({ id: 'old-paid', status: 'PAID', createdAt: old }))

        const result: any = await adminExpireHandler(makeEvent({ auth: { id: 'admin-1', role: 'ADMIN' }, headers: { 'accept-language': 'en' } }))
        expect(result.statusCode).toBe(200)
        expect(result.data).toEqual({ count: 1 })
        expect(result.message).toBe('Expired orders: 1')
        expect(mocks.db.current.state.orders.get('old-pending').status).toBe('EXPIRED')
        expect(mocks.db.current.state.orders.get('recent-pending').status).toBe('PENDING')
        expect(mocks.db.current.state.orders.get('old-paid').status).toBe('PAID')
        expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
            action: 'order.expire',
            actorId: 'admin-1',
            metadata: { count: 1 },
        }))
        await expect(adminExpireHandler(makeEvent({ auth: { id: 'user-a', role: 'USER' } }))).rejects.toMatchObject({ statusCode: 403 })
    })

    it('Webhook 校验 token、幂等入库并发送本地化新订单通知', async () => {
        const payload = {
            data: {
                order: {
                    custom_order_id: 'wh-1',
                    out_trade_no: 'out-1',
                    status: 2,
                    total_amount: 10,
                    plan_id: 'cp-1',
                    user_id: 'user-a',
                    month: 3,
                    remark: 'webhook remark',
                    product_type: 0,
                },
            },
        }
        mocks.query = { webhookToken: 'secret-token' }
        mocks.rawBody = JSON.stringify(payload)
        const ok: any = await runWebhook(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(ok).toEqual({ ec: 200, em: 'Processed successfully' })
        expect(mocks.db.current.state.orders.size).toBe(1)
        const created = [...mocks.db.current.state.orders.values()][0]
        expect(created).toMatchObject({ customOrderId: 'wh-1', channelOrderId: 'out-1', status: 'PAID', amount: '10' })
        expect(mocks.push).toHaveBeenCalledWith('New order notification', expect.stringContaining('Order number: wh-1'))
        expect(mocks.db.current.state.webhookLogs.size).toBe(1)

        const again: any = await runWebhook(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(again).toEqual({ ec: 200, em: 'Processed successfully' })
        expect(mocks.db.current.state.orders.size).toBe(1)

        mocks.query = { webhookToken: 'bad-token' }
        await expect(runWebhook(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Invalid Webhook Token',
            data: { code: 'WEBHOOK_TOKEN_INVALID' },
        })
        mocks.runtime.current = { apiKeys: 'test-key' }
        await expect(runWebhook(makeEvent())).rejects.toMatchObject({ statusCode: 401 })
    })

    it('同步接口仅管理员可调用并写入爱发电订单', async () => {
        mocks.queryOrder.mockResolvedValueOnce({
            ec: 200,
            data: {
                list: [{
                    custom_order_id: 'sync-1',
                    out_trade_no: 'sync-out-1',
                    status: 2,
                    total_amount: 10,
                    plan_id: 'cp-1',
                    user_id: 'user-a',
                    month: 3,
                    product_type: 0,
                }],
            },
        })
        const result: any = await syncHandler(makeEvent({ auth: { id: 'admin-1', role: 'ADMIN' }, body: {} }))
        expect(result.statusCode).toBe(200)
        expect(result.data.count).toBe(1)
        expect([...mocks.db.current.state.orders.values()][0]).toMatchObject({
            customOrderId: 'sync-1',
            channelOrderId: 'sync-out-1',
            status: 'PAID',
            amount: 10,
        })
        expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
            action: 'order.sync',
            actorId: 'admin-1',
            metadata: expect.objectContaining({ page: 1, per_page: 50, count: 1 }),
        }))

        await expect(syncHandler(makeEvent({ auth: { id: 'user-a', role: 'USER' }, body: {} }))).rejects.toMatchObject({ statusCode: 403 })
        mocks.queryOrder.mockResolvedValueOnce({ ec: 500, em: '' })
        await expect(syncHandler(makeEvent({ auth: { id: 'admin-1', role: 'ADMIN' }, body: {}, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 500,
            message: 'Order sync failed',
            data: { code: 'ORDER_SYNC_FAILED' },
        })
    })
})
