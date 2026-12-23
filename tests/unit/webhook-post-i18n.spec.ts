// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { callWithNuxt } from 'nuxt/app'

const mocks = vi.hoisted(() => {
    const saved: any[] = []
    const logRepo = {
        save: vi.fn(async (value: any) => value),
    }
    const manager = {
        findOne: vi.fn(async (): Promise<any> => null),
        create: vi.fn((_entity: unknown, value: any) => ({ ...value, id: 'order-new' })),
        save: vi.fn(async (value: any) => value),
    }
    const dataSource = {
        getRepository: () => logRepo,
        transaction: vi.fn(async (callback: (m: typeof manager) => Promise<unknown>) => callback(manager)),
    }
    return {
        saved,
        logRepo,
        manager,
        dataSource,
        push: vi.fn(async () => undefined),
        runtimeConfig: { value: { webhookToken: 'secret-token' } as Record<string, unknown> },
        getQuery: vi.fn((): Record<string, unknown> => ({ webhookToken: 'secret-token' })),
        getHeader: vi.fn((): string => ''),
        readRawBody: vi.fn(async (): Promise<string> => ''),
    }
})

vi.mock('h3', () => ({
    defineEventHandler: <T>(handler: T) => handler,
    createError: (input: { statusCode?: number, message?: string, data?: unknown }) => Object.assign(new Error(input.message), input),
    getQuery: () => mocks.getQuery(),
    getHeader: () => mocks.getHeader(),
    readRawBody: () => mocks.readRawBody(),
}))

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => mocks.dataSource,
}))

vi.mock('@/server/utils/push', () => ({
    batchPushAllInOne: mocks.push,
}))

vi.mock('@/server/entities/order', () => ({
    Order: class Order {},
    OrderStatus: { PENDING: 'PENDING', PAID: 'PAID', FAILED: 'FAILED', EXPIRED: 'EXPIRED' },
}))

vi.mock('@/server/entities/webhook-log', () => ({
    WebhookLog: class WebhookLog {},
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('getQuery', () => mocks.getQuery())
vi.stubGlobal('getHeader', () => mocks.getHeader())
vi.stubGlobal('readRawBody', () => mocks.readRawBody())

const fakeNuxt = {
    _id: 'nuxt-app',
    get $config() {
        return mocks.runtimeConfig.value
    },
    vueApp: { runWithContext: (fn: () => unknown) => fn() },
} as any
const runWebhook = (event: any) => callWithNuxt(fakeNuxt, () => webhookHandler(event))

const { default: webhookHandler } = await import('@/server/api/afdian/webhook.post')

function makeEvent(options: { body?: string, headers?: Record<string, string>, query?: Record<string, unknown> } = {}) {
    const headers = options.headers || {}
    return {
        body: options.body,
        node: { req: { headers, url: '/' }, res: { setHeader: vi.fn(), getHeader: vi.fn() } },
        headers: new Headers(headers),
    } as any
}

const validPayload = {
    data: {
        order: {
            custom_order_id: 'custom-1',
            out_trade_no: 'out-1',
            status: 2,
            total_amount: 10,
            plan_id: 'plan-1',
            user_id: 'user-1',
            month: 1,
            remark: 'hello',
            product_type: 0,
        },
    },
}

describe('爱发电 Webhook 接口本地化', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.runtimeConfig.value = { webhookToken: 'secret-token' }
        mocks.getQuery.mockReturnValue({ webhookToken: 'secret-token' })
        mocks.getHeader.mockReturnValue('')
        mocks.readRawBody.mockResolvedValue('')
        mocks.manager.findOne.mockResolvedValue(null)
    })

    it('token/body/json/校验错误按语言本地化并保持状态码与 code', async () => {
        mocks.getQuery.mockReturnValueOnce({ webhookToken: 'bad', lang: 'en' })
        await expect(runWebhook(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Invalid Webhook Token',
            data: { code: 'WEBHOOK_TOKEN_INVALID' },
        })
        mocks.getQuery.mockReturnValueOnce({ webhookToken: 'bad' })
        await expect(runWebhook(makeEvent())).rejects.toMatchObject({
            statusCode: 401,
            message: 'Webhook Token 错误',
            data: { code: 'WEBHOOK_TOKEN_INVALID' },
        })

        mocks.getQuery.mockReturnValueOnce({ webhookToken: 'secret-token', lang: 'en' })
        mocks.getHeader.mockReturnValueOnce(String(300 * 1024))
        await expect(runWebhook(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 413,
            message: 'Request body is too large',
            data: { code: 'WEBHOOK_BODY_TOO_LARGE' },
        })

        mocks.getQuery.mockReturnValueOnce({ webhookToken: 'secret-token', lang: 'en' })
        await expect(runWebhook(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Request body is empty',
            data: { code: 'WEBHOOK_BODY_EMPTY' },
        })

        mocks.getQuery.mockReturnValueOnce({ webhookToken: 'secret-token', lang: 'en' })
        mocks.readRawBody.mockResolvedValueOnce('{invalid')
        await expect(runWebhook(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Request body is not valid JSON',
            data: { code: 'WEBHOOK_INVALID_JSON' },
        })

        mocks.getQuery.mockReturnValueOnce({ webhookToken: 'secret-token', lang: 'en' })
        mocks.readRawBody.mockResolvedValueOnce(JSON.stringify({ data: { order: {} } }))
        await expect(runWebhook(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: expect.stringContaining('Invalid input'),
            data: expect.objectContaining({
                code: 'VALIDATION_ERROR',
                issues: expect.arrayContaining([expect.objectContaining({ message: 'Invalid input' })]),
            }),
        })
    })

    it('成功与失败响应及推送内容按语言本地化', async () => {
        mocks.getQuery.mockReturnValueOnce({ webhookToken: 'secret-token', lang: 'en' })
        mocks.readRawBody.mockResolvedValueOnce(JSON.stringify(validPayload))
        const okEn = await runWebhook(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(okEn).toEqual({ ec: 200, em: 'Processed successfully' })
        expect(mocks.push).toHaveBeenCalledWith('New order notification', expect.stringContaining('Order number: custom-1'))
        expect(mocks.push).toHaveBeenCalledWith('New order notification', expect.stringContaining('Order status: Paid'))
        expect(mocks.push).toHaveBeenCalledWith('New order notification', expect.stringContaining('Amount: ¥10'))
        expect(mocks.manager.save).toHaveBeenCalledWith(expect.objectContaining({
            customOrderId: 'custom-1',
            status: 'PAID',
            amount: '10',
        }))

        mocks.getQuery.mockReturnValueOnce({ webhookToken: 'secret-token' })
        mocks.readRawBody.mockResolvedValueOnce(JSON.stringify(validPayload))
        const okZh = await runWebhook(makeEvent())
        expect(okZh).toEqual({ ec: 200, em: '处理成功' })
        expect(mocks.push).toHaveBeenCalledWith('新订单通知', expect.stringContaining('订单号: custom-1'))
        expect(mocks.push).toHaveBeenCalledWith('新订单通知', expect.stringContaining('订单状态: 已支付'))
        expect(mocks.push).toHaveBeenCalledWith('新订单通知', expect.stringContaining('金额: 10 元'))

        mocks.getQuery.mockReturnValueOnce({ webhookToken: 'secret-token', lang: 'en' })
        mocks.readRawBody.mockResolvedValueOnce(JSON.stringify(validPayload))
        mocks.dataSource.transaction.mockRejectedValueOnce(new Error('db down'))
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const failedEn = await runWebhook(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(failedEn).toEqual({ ec: 500, em: 'Internal server error' })
        mocks.getQuery.mockReturnValueOnce({ webhookToken: 'secret-token' })
        mocks.readRawBody.mockResolvedValueOnce(JSON.stringify(validPayload))
        mocks.dataSource.transaction.mockRejectedValueOnce(new Error('db down'))
        const failedZh = await runWebhook(makeEvent())
        expect(failedZh).toEqual({ ec: 500, em: '服务器内部错误' })
    })
})
