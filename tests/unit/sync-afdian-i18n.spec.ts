// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
    queryOrder: vi.fn(),
    orderRepo: {
        find: vi.fn(async (): Promise<any[]> => []),
        save: vi.fn(async (value: any) => value),
    },
    manager: {
        getRepository: (entity: any) => entity?.name === 'Order' ? mocks.orderRepo : mocks.orderRepo,
    },
}))

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => ({
        transaction: async (callback: (manager: typeof mocks.manager) => Promise<unknown>) => callback(mocks.manager),
    }),
}))

vi.mock('@/server/utils/afdian', () => ({
    useAfdian: () => ({ client: { queryOrder: mocks.queryOrder } }),
}))

vi.mock('@/server/entities/order', () => ({
    Order: class Order {},
    OrderStatus: { PENDING: 'PENDING', PAID: 'PAID', FAILED: 'FAILED', EXPIRED: 'EXPIRED' },
}))

const { syncAfdianOrders } = await import('@/server/utils/orders/sync-afdian')

describe('同步爱发电订单错误本地化', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('使用 locale 生成默认同步失败消息并透传上游消息', async () => {
        mocks.queryOrder.mockResolvedValueOnce({ ec: 500, em: '' })
        await expect(syncAfdianOrders({}, 'en')).rejects.toThrow('Order sync failed')
        mocks.queryOrder.mockResolvedValueOnce({ ec: 500, em: '' })
        await expect(syncAfdianOrders()).rejects.toThrow('订单同步失败')
        mocks.queryOrder.mockResolvedValueOnce({ ec: 500, em: 'upstream message' })
        await expect(syncAfdianOrders({}, 'en')).rejects.toThrow('upstream message')
    })

    it('成功时保持响应结构', async () => {
        mocks.queryOrder.mockResolvedValueOnce({
            ec: 200,
            data: {
                list: [{
                    custom_order_id: 'custom-1',
                    out_trade_no: 'out-1',
                    status: 2,
                    total_amount: 10,
                }],
            },
        })
        const result = await syncAfdianOrders({}, 'en')
        expect(result).toMatchObject({ statusCode: 200, data: { count: 1 } })
        expect(mocks.orderRepo.save).toHaveBeenCalledWith(expect.objectContaining({ customOrderId: 'custom-1', status: 'PAID' }))
    })
})
