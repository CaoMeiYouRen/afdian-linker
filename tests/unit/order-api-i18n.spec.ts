// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
    const orderRepo = {
        find: vi.fn(async (): Promise<any[]> => []),
        findOne: vi.fn(async (): Promise<any> => null),
        findAndCount: vi.fn(async (): Promise<[any[], number]> => [[], 0]),
        save: vi.fn(async (value: any): Promise<any> => value),
        create: vi.fn((value: any) => value),
    }
    const planRepo = {
        findOneBy: vi.fn(async (): Promise<any> => null),
        findAndCount: vi.fn(async (): Promise<[any[], number]> => [[], 0]),
    }
    return {
        orderRepo,
        planRepo,
        verifyApiKey: vi.fn(async () => true),
        getQuery: vi.fn((): Record<string, unknown> => ({})),
        getHeader: vi.fn(() => 'key'),
        getRouterParam: vi.fn((): string | undefined => 'order-1'),
        syncAfdianOrders: vi.fn(),
        audit: vi.fn(async () => undefined),
    }
})

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => ({
        getRepository: (entity: any) => entity?.name === 'Plan' ? mocks.planRepo : mocks.orderRepo,
    }),
}))

vi.mock('@/server/utils/auth', () => ({
    verifyApiKey: mocks.verifyApiKey,
    requireAdmin: vi.fn(async () => ({ id: 'admin-1', role: 'ADMIN' })),
    requireAuth: vi.fn(async () => ({ id: 'user-1', role: 'USER' })),
}))

vi.mock('@/server/utils/request', () => ({
    assertSameOrigin: vi.fn(),
}))

vi.mock('@/server/utils/orders/sync-afdian', () => ({
    syncAfdianOrders: mocks.syncAfdianOrders,
}))

vi.mock('@/server/utils/audit', () => ({
    recordAuditLog: mocks.audit,
}))

vi.mock('@/server/entities/order', () => ({
    Order: class Order {},
    OrderStatus: { PENDING: 'PENDING', PAID: 'PAID', FAILED: 'FAILED', EXPIRED: 'EXPIRED' },
}))

vi.mock('@/server/entities/plan', () => ({
    Plan: class Plan {},
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('getQuery', () => mocks.getQuery())
vi.stubGlobal('readBody', (event: { body: unknown }) => event.body)
vi.stubGlobal('getHeader', () => mocks.getHeader())
vi.stubGlobal('getRouterParam', () => mocks.getRouterParam())
vi.stubGlobal('requireAdmin', vi.fn(async () => ({ id: 'admin-1', role: 'ADMIN' })))

const { default: orderDetailHandler } = await import('@/server/api/orders/[id].get')
const { default: ordersListHandler } = await import('@/server/api/orders/index.get')
const { default: plansListHandler } = await import('@/server/api/plans/index.get')
const { default: adminOrdersHandler } = await import('@/server/api/admin/orders.get')
const { default: adminPlansHandler } = await import('@/server/api/admin/plans/index.get')
const { default: publicOrderDetailHandler } = await import('@/server/api/public/orders/[id].get')
const { default: publicOrdersListHandler } = await import('@/server/api/public/orders/index.get')
const { default: syncHandler } = await import('@/server/api/afdian/sync.post')
const { default: adminExpireHandler } = await import('@/server/api/admin/orders/expire.post')
const { expirePendingOrders } = await import('@/server/utils/orders/expire')

function makeEvent(options: { body?: unknown, query?: Record<string, unknown>, auth?: unknown, headers?: Record<string, string> } = {}) {
    const headers = options.headers || {}
    return {
        body: options.body,
        query: options.query || {},
        context: { auth: options.auth },
        node: { req: { headers, url: '/' }, res: { setHeader: vi.fn(), getHeader: vi.fn() } },
        headers: new Headers(headers),
    } as any
}

describe('订单/方案/公共/同步 API 本地化', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.getHeader.mockReturnValue('key')
        mocks.getRouterParam.mockReturnValue('order-1')
        mocks.getQuery.mockReturnValue({})
        mocks.verifyApiKey.mockResolvedValue(true)
        mocks.orderRepo.find.mockResolvedValue([])
        mocks.orderRepo.findOne.mockResolvedValue(null)
        mocks.orderRepo.findAndCount.mockResolvedValue([[], 0])
        mocks.planRepo.findAndCount.mockResolvedValue([[], 0])
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('订单详情/列表公开错误按语言本地化并保持状态码', async () => {
        mocks.getRouterParam.mockReturnValueOnce(undefined)
        await expect(orderDetailHandler(makeEvent({ auth: { id: 'u1', role: 'USER' }, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Order ID is required',
            data: { code: 'ORDER_ID_REQUIRED' },
        })
        mocks.getRouterParam.mockReturnValueOnce(undefined)
        await expect(orderDetailHandler(makeEvent({ auth: { id: 'u1', role: 'USER' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: '订单ID不能为空',
            data: { code: 'ORDER_ID_REQUIRED' },
        })

        await expect(orderDetailHandler(makeEvent({ auth: { id: 'u1', role: 'USER' }, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 404,
            message: 'Order not found',
            data: { code: 'ORDER_NOT_FOUND' },
        })

        const order = {
            id: 'order-1',
            customOrderId: 'custom-1',
            status: 'PAID',
            amount: '10.00',
            currency: 'CNY',
            paymentChannel: 'afdian',
            createdAt: new Date('2026-01-01T00:00:00Z'),
            updatedAt: new Date('2026-01-02T00:00:00Z'),
            plan: { id: 'plan-1', title: 'Plan' },
        }
        mocks.orderRepo.findOne.mockResolvedValueOnce(order)
        const detail = await orderDetailHandler(makeEvent({ auth: { id: 'u1', role: 'USER' } }))
        expect(detail.statusCode).toBe(200)
        expect(mocks.orderRepo.findOne).toHaveBeenLastCalledWith({
            where: { id: 'order-1', userId: 'u1' },
            relations: ['plan'],
        })
        expect(detail.data?.order).toMatchObject({ id: 'order-1', customOrderId: 'custom-1' })
    })

    it('订单/方案列表校验错误本地化并保留非管理员订单隔离', async () => {
        mocks.getQuery.mockReturnValueOnce({ page: '0' })
        await expect(ordersListHandler(makeEvent({ auth: { id: 'u1', role: 'USER' }, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Page must be a number greater than or equal to 1',
            data: expect.objectContaining({
                code: 'VALIDATION_ERROR',
                issues: [expect.objectContaining({ path: ['page'], message: 'Page must be a number greater than or equal to 1' })],
            }),
        })
        mocks.getQuery.mockReturnValueOnce({ status: 'BAD', sort: 'bad' })
        await expect(ordersListHandler(makeEvent({ auth: { id: 'u1', role: 'USER' }, headers: { cookie: 'afdian_locale=en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Invalid order status, Invalid sort field',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })

        mocks.getQuery.mockReturnValueOnce({ page: '2', userId: 'attacker' })
        const list = await ordersListHandler(makeEvent({ auth: { id: 'u1', role: 'USER' } }))
        expect(list.statusCode).toBe(200)
        expect(mocks.orderRepo.findAndCount).toHaveBeenCalledWith(expect.objectContaining({
            where: { userId: 'u1' },
            skip: 20,
            take: 20,
        }))

        mocks.getQuery.mockReturnValueOnce({ page: '0' })
        await expect(plansListHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Page must be a number greater than or equal to 1',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
        mocks.getQuery.mockReturnValueOnce({})
        const plans = await plansListHandler(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(plans.statusCode).toBe(200)
        expect(mocks.planRepo.findAndCount).toHaveBeenCalledWith(expect.objectContaining({ where: { enabled: true } }))
    })

    it('公共订单 API 校验 API Key、订单存在与查询校验并本地化', async () => {
        mocks.verifyApiKey.mockResolvedValueOnce(false)
        await expect(publicOrderDetailHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Invalid API key',
            data: { code: 'PUBLIC_INVALID_API_KEY' },
        })
        mocks.verifyApiKey.mockResolvedValueOnce(false)
        await expect(publicOrderDetailHandler(makeEvent())).rejects.toMatchObject({
            statusCode: 401,
            message: '无效的API Key',
            data: { code: 'PUBLIC_INVALID_API_KEY' },
        })

        mocks.getRouterParam.mockReturnValueOnce(undefined)
        await expect(publicOrderDetailHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Order ID is required',
            data: { code: 'ORDER_ID_REQUIRED' },
        })
        await expect(publicOrderDetailHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 404,
            message: 'Order not found',
            data: { code: 'ORDER_NOT_FOUND' },
        })

        mocks.orderRepo.findOne.mockResolvedValueOnce({
            id: 'order-1',
            customOrderId: 'custom-1',
            status: 'PAID',
            amount: '10.00',
            currency: 'CNY',
            paymentChannel: 'afdian',
            createdAt: new Date('2026-01-01T00:00:00Z'),
            updatedAt: new Date('2026-01-02T00:00:00Z'),
            rawData: { address_person: '张三' },
        })
        const detail = await publicOrderDetailHandler(makeEvent())
        expect(detail.statusCode).toBe(200)
        expect(detail.data?.order).not.toHaveProperty('rawData')
        expect(detail.data?.order).toMatchObject({ id: 'order-1', amount: 10 })

        mocks.verifyApiKey.mockResolvedValueOnce(false)
        await expect(publicOrdersListHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Invalid API key',
            data: { code: 'PUBLIC_INVALID_API_KEY' },
        })
        mocks.getQuery.mockReturnValueOnce({ perPage: '1000' })
        await expect(publicOrdersListHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Items per page must be between 1 and 100',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
        const list = await publicOrdersListHandler(makeEvent())
        expect(list.statusCode).toBe(200)
        expect(list.data?.items).toEqual([])
    })

    it('同步接口校验与失败消息本地化并回退到通用错误', async () => {
        mocks.getQuery.mockReturnValue({})
        await expect(syncHandler(makeEvent({ body: { page: 0, per_page: 101 }, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Page must be a number greater than or equal to 1, Items per page must be between 1 and 100',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })

        mocks.syncAfdianOrders.mockResolvedValueOnce({ statusCode: 200, message: 'ok', data: { orders: [], count: 0 } })
        const ok = await syncHandler(makeEvent({ body: { page: 1 }, headers: { 'accept-language': 'en' } }))
        expect(ok.statusCode).toBe(200)
        expect(mocks.syncAfdianOrders).toHaveBeenCalledWith({ page: 1, per_page: 50 }, 'en')

        mocks.syncAfdianOrders.mockRejectedValueOnce(new Error('upstream failed'))
        await expect(syncHandler(makeEvent({ body: {}, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 500,
            message: 'Order sync failed',
            data: { code: 'ORDER_SYNC_FAILED' },
        })
        mocks.syncAfdianOrders.mockRejectedValueOnce(new Error('upstream failed'))
        await expect(syncHandler(makeEvent({ body: {} }))).rejects.toMatchObject({
            statusCode: 500,
            message: '订单同步失败',
            data: { code: 'ORDER_SYNC_FAILED' },
        })
    })

    it('过期订单消息按 locale 生成并保持中文默认', async () => {
        expect(await expirePendingOrders()).toMatchObject({ count: 0, message: '已过期订单数: 0' })
        expect(await expirePendingOrders('en')).toMatchObject({ count: 0, message: 'Expired orders: 0' })

        mocks.orderRepo.find.mockResolvedValueOnce([{ id: 'o1', status: 'PENDING' }])
        const expired = await expirePendingOrders('en')
        expect(expired).toMatchObject({ count: 1, message: 'Expired orders: 1' })
        expect(mocks.orderRepo.save).toHaveBeenCalledWith([expect.objectContaining({ id: 'o1', status: 'EXPIRED' })])

        const resEn = await adminExpireHandler(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(resEn.statusCode).toBe(200)
        expect(resEn.message).toBe('Expired orders: 0')
        const resZh = await adminExpireHandler(makeEvent())
        expect(resZh.message).toBe('已过期订单数: 0')
    })
    it('后台订单/方案列表校验错误本地化且不泄露内部 key', async () => {
        mocks.getQuery.mockReturnValueOnce({ page: '0', sort: 'bad' })
        await expect(adminOrdersHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Page must be a number greater than or equal to 1, Invalid sort field',
            data: expect.objectContaining({
                code: 'VALIDATION_ERROR',
                issues: [
                    expect.objectContaining({ path: ['page'], message: 'Page must be a number greater than or equal to 1' }),
                    expect.objectContaining({ path: ['sort'], message: 'Invalid sort field' }),
                ],
            }),
        })
        mocks.getQuery.mockReturnValueOnce({ page: '0' })
        await expect(adminOrdersHandler(makeEvent())).rejects.toMatchObject({
            statusCode: 400,
            message: '页码必须是大于等于 1 的数字',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })

        mocks.getQuery.mockReturnValueOnce({ productType: 'bad', order: 'UP' })
        await expect(adminPlansHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Invalid product type, Invalid sort direction',
            data: expect.objectContaining({
                code: 'VALIDATION_ERROR',
                issues: [
                    expect.objectContaining({ path: ['productType'], message: 'Invalid product type' }),
                    expect.objectContaining({ path: ['order'], message: 'Invalid sort direction' }),
                ],
            }),
        })
        mocks.getQuery.mockReturnValueOnce({ page: '0' })
        await expect(adminPlansHandler(makeEvent())).rejects.toMatchObject({
            statusCode: 400,
            message: '页码必须是大于等于 1 的数字',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
    })

})
