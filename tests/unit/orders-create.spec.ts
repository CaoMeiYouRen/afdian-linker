// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
    const plans = new Map<string, any>()
    const orderRepo = {
        create: vi.fn((data: any) => ({ ...data, id: 'order-1' })),
        save: vi.fn(async (order: any) => order),
    }
    const planRepo = {
        findOneBy: vi.fn(async (where: { id: string }) => plans.get(where.id) ?? null),
    }
    return {
        plans,
        orderRepo,
        planRepo,
        channel: { generatePayUrl: vi.fn(async (order: any) => `https://pay.example/${order.customOrderId}`) },
        auth: { id: 'user-1', role: 'USER' },
    }
})

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => ({
        getRepository: (entity: any) => entity?.name === 'Plan' ? mocks.planRepo : mocks.orderRepo,
    }),
}))

vi.mock('@/server/utils/channels', () => ({
    paymentChannels: new Proxy({}, {
        get: (_target, key) => key === 'afdian' ? mocks.channel : undefined,
    }),
}))

vi.mock('@/server/utils/auth', () => ({
    requireAuth: vi.fn(async () => mocks.auth),
}))

vi.stubGlobal('defineEventHandler', <T>(h: T) => h)
vi.stubGlobal('createError', (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input))
vi.stubGlobal('readBody', (event: { body: unknown }) => event.body)

const { default: handler } = await import('@/server/api/orders/create.post')
const { Plan } = await import('@/server/entities/plan')

function makeEvent(body: Record<string, unknown>, headers: Record<string, string> = {}) {
    return {
        body,
        node: { req: { headers: { 'sec-fetch-site': 'same-origin', ...headers } } },
        headers: new Headers(headers),
    } as any
}

const PLAN_ID = '11111111-1111-4111-8111-111111111111'

describe('POST /api/orders/create 服务端订单校验', () => {
    beforeEach(() => {
        mocks.plans.clear()
        vi.clearAllMocks()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.stubGlobal('defineEventHandler', <T>(h: T) => h)
        vi.stubGlobal('createError', (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input))
        vi.stubGlobal('readBody', (event: { body: unknown }) => event.body)
    })

    it('以服务端启用的方案为事实源，忽略客户端篡改的金额/方案/渠道参数', async () => {
        mocks.plans.set(PLAN_ID, {
            id: PLAN_ID,
            enabled: true,
            amount: '10.00',
            currency: 'CNY',
            paymentChannel: 'afdian',
            channelPlanId: 'afdian-plan-real',
            month: 3,
            productType: 0,
            name: Plan.name,
        })
        const result = await handler(makeEvent({
            planId: PLAN_ID,
            amount: 0.01,
            month: 36,
            channel: 'evil-channel',
            channelPlanId: 'attacker-plan',
            productType: 1,
            remark: '留言',
        }))
        expect(result.statusCode).toBe(200)
        expect(mocks.orderRepo.create).toHaveBeenCalledWith(expect.objectContaining({
            paymentChannel: 'afdian',
            amount: '10.00',
            currency: 'CNY',
            userId: 'user-1',
            planId: PLAN_ID,
            metaData: {
                month: 3,
                remark: '留言',
                plan_id: 'afdian-plan-real',
                product_type: 0,
            },
        }))
        expect(mocks.orderRepo.save).toHaveBeenCalledTimes(1)
        expect(mocks.channel.generatePayUrl).toHaveBeenCalledTimes(1)
    })

    it('拒绝已停用/不存在的方案且不落库', async () => {
        mocks.plans.set(PLAN_ID, {
            id: PLAN_ID,
            enabled: false,
            amount: '10.00',
            currency: 'CNY',
            paymentChannel: 'afdian',
            channelPlanId: 'afdian-plan-real',
            month: 1,
            productType: 0,
            name: Plan.name,
        })
        await expect(handler(makeEvent({ planId: PLAN_ID }))).rejects.toMatchObject({ statusCode: 400 })
        expect(mocks.orderRepo.save).not.toHaveBeenCalled()
    })

    it('拒绝不支持的支付渠道且不落库', async () => {
        mocks.plans.set(PLAN_ID, {
            id: PLAN_ID,
            enabled: true,
            amount: '10.00',
            currency: 'CNY',
            paymentChannel: 'unsupported-channel',
            channelPlanId: 'x',
            month: 1,
            productType: 0,
            name: Plan.name,
        })
        await expect(handler(makeEvent({ planId: PLAN_ID }))).rejects.toMatchObject({ statusCode: 400 })
        expect(mocks.orderRepo.save).not.toHaveBeenCalled()
    })

    it('拒绝非法 planId', async () => {
        await expect(handler(makeEvent({ planId: 'not-a-uuid' }))).rejects.toMatchObject({ statusCode: 400 })
        expect(mocks.planRepo.findOneBy).not.toHaveBeenCalled()
        expect(mocks.orderRepo.save).not.toHaveBeenCalled()
    })
    it('按请求语言本地化方案/渠道/校验错误并带稳定 code', async () => {
        mocks.plans.set(PLAN_ID, {
            id: PLAN_ID,
            enabled: false,
            amount: '10.00',
            currency: 'CNY',
            paymentChannel: 'afdian',
            channelPlanId: 'afdian-plan-real',
            month: 1,
            productType: 0,
            name: Plan.name,
        })
        await expect(handler(makeEvent({ planId: PLAN_ID }, { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'The plan does not exist or is disabled',
            data: { code: 'ORDER_PLAN_INVALID' },
        })
        await expect(handler(makeEvent({ planId: PLAN_ID }))).rejects.toMatchObject({
            statusCode: 400,
            message: '方案不存在或已停用',
            data: { code: 'ORDER_PLAN_INVALID' },
        })

        mocks.plans.set(PLAN_ID, {
            id: PLAN_ID,
            enabled: true,
            amount: '10.00',
            currency: 'CNY',
            paymentChannel: 'unsupported-channel',
            channelPlanId: 'x',
            month: 1,
            productType: 0,
            name: Plan.name,
        })
        await expect(handler(makeEvent({ planId: PLAN_ID }, { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Unsupported payment channel',
            data: { code: 'ORDER_CHANNEL_UNSUPPORTED' },
        })
        await expect(handler(makeEvent({ planId: PLAN_ID }))).rejects.toMatchObject({
            statusCode: 400,
            message: '不支持的支付渠道',
            data: { code: 'ORDER_CHANNEL_UNSUPPORTED' },
        })

        await expect(handler(makeEvent({ planId: 'not-a-uuid' }, { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Invalid plan ID',
            data: expect.objectContaining({
                code: 'VALIDATION_ERROR',
                issues: [expect.objectContaining({ path: ['planId'], message: 'Invalid plan ID' })],
            }),
        })
        await expect(handler(makeEvent({ planId: PLAN_ID, remark: 'x'.repeat(256) }, { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Remark must be at most 255 characters',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
    })

})
