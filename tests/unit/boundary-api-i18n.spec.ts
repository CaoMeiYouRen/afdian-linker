// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
    const codeRepo = {
        find: vi.fn(async (): Promise<any[]> => []),
        remove: vi.fn(async (rows: any[]): Promise<any[]> => rows),
    }
    const orderRepo = {
        find: vi.fn(async (): Promise<any[]> => []),
        save: vi.fn(async (rows: any): Promise<any> => rows),
    }
    const webhookLogRepo = {
        findAndCount: vi.fn(async (): Promise<[any[], number]> => [[], 0]),
    }
    const auditLogRepo = {
        findAndCount: vi.fn(async (): Promise<[any[], number]> => [[], 0]),
    }
    return {
        codeRepo,
        orderRepo,
        webhookLogRepo,
        auditLogRepo,
        checkDBHealth: vi.fn(async () => true),
        isCronAuthorized: vi.fn(() => true),
        requireAdmin: vi.fn(async () => ({ id: 'admin-1', role: 'ADMIN' })),
        syncAfdianOrders: vi.fn(async () => ({ statusCode: 200, message: 'ok', data: { orders: [], count: 0 } })),
        getQuery: vi.fn((): Record<string, unknown> => ({})),
        audit: vi.fn(async () => undefined),
    }
})

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => ({
        getRepository: (entity: any) => {
            if (entity?.name === 'VerificationCode') {
                return mocks.codeRepo
            }
            if (entity?.name === 'Order') {
                return mocks.orderRepo
            }
            if (entity?.name === 'WebhookLog') {
                return mocks.webhookLogRepo
            }
            return mocks.auditLogRepo
        },
    }),
    checkDBHealth: mocks.checkDBHealth,
}))

vi.mock('@/server/utils/auth', () => ({
    isCronAuthorized: mocks.isCronAuthorized,
    requireAdmin: mocks.requireAdmin,
}))

vi.mock('@/server/utils/orders/sync-afdian', () => ({
    syncAfdianOrders: mocks.syncAfdianOrders,
}))

vi.mock('@/server/utils/audit', () => ({
    recordAuditLog: mocks.audit,
}))

vi.mock('@/server/entities/verification-code', () => ({
    VerificationCode: class VerificationCode {},
}))

vi.mock('@/server/entities/order', () => ({
    Order: class Order {},
    OrderStatus: { PENDING: 'PENDING', PAID: 'PAID', FAILED: 'FAILED', EXPIRED: 'EXPIRED' },
}))

vi.mock('@/server/entities/webhook-log', () => ({
    WebhookLog: class WebhookLog {},
}))

vi.mock('@/server/entities/audit-log', () => ({
    AuditLog: class AuditLog {},
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('getQuery', () => mocks.getQuery())
vi.stubGlobal('getRequestIP', () => '10.0.0.1')
vi.stubGlobal('requireAdmin', (...args: unknown[]) => mocks.requireAdmin(...(args as [])))

const { default: healthHandler } = await import('@/server/api/health')
const { default: indexHandler } = await import('@/server/api/index')
const { default: cronHandler } = await import('@/server/api/cron/index')
const { default: cleanupHandler } = await import('@/server/api/admin/verification-codes/cleanup.post')
const { default: webhookLogsHandler } = await import('@/server/api/admin/webhook-logs.get')
const { default: auditLogsHandler } = await import('@/server/api/admin/audit-logs.get')
const { cleanupVerificationCodes } = await import('@/server/utils/verification-codes/cleanup')
const { rateLimit } = await import('@/server/utils/rate-limit')

function makeEvent(options: { query?: Record<string, unknown>, headers?: Record<string, string> } = {}) {
    const headers = { 'sec-fetch-site': 'same-origin', ...options.headers }
    return {
        path: '/api/test',
        query: options.query || {},
        node: { req: { headers, url: '/' }, res: { setHeader: vi.fn(), getHeader: vi.fn() } },
        headers: new Headers(headers),
    } as any
}

describe('边界中间件/健康检查/清理日志/审计/限流本地化', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.getQuery.mockReturnValue({})
        mocks.isCronAuthorized.mockReturnValue(true)
        mocks.checkDBHealth.mockResolvedValue(true)
        mocks.codeRepo.find.mockResolvedValue([])
        mocks.codeRepo.remove.mockImplementation(async (rows: any[]) => rows)
        mocks.orderRepo.find.mockResolvedValue([])
        mocks.webhookLogRepo.findAndCount.mockResolvedValue([[], 0])
        mocks.auditLogRepo.findAndCount.mockResolvedValue([[], 0])
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('健康检查与根 API 消息本地化并保留校验语义', async () => {
        const en = await indexHandler(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(en.statusCode).toBe(200)
        expect(en.message).toBe('API Service Running')
        const zh = await indexHandler(makeEvent())
        expect(zh.message).toBe('API 服务运行中')

        const healthEn = await healthHandler(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(healthEn.statusCode).toBe(200)
        expect(healthEn.message).toBe('Health check succeeded')
        const healthZh = await healthHandler(makeEvent())
        expect(healthZh.message).toBe('健康检查成功')

        mocks.getQuery.mockReturnValueOnce({ deep: 'true' })
        const deep = await healthHandler(makeEvent())
        expect(deep.data).toMatchObject({ checks: { server: 'healthy', database: 'healthy' } })
        expect(mocks.checkDBHealth).toHaveBeenCalled()

        mocks.getQuery.mockReturnValueOnce({ deep: 'maybe' })
        await expect(healthHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'The deep parameter must be true or false',
            data: expect.objectContaining({
                code: 'VALIDATION_ERROR',
                issues: [expect.objectContaining({ path: ['deep'], message: 'The deep parameter must be true or false' })],
            }),
        })
        mocks.getQuery.mockReturnValueOnce({ unknown: 'x' })
        await expect(healthHandler(makeEvent({ headers: { cookie: 'afdian_locale=en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Request contains an invalid field',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
    })

    it('cron 鉴权与结果消息本地化', async () => {
        mocks.isCronAuthorized.mockReturnValueOnce(false)
        await expect(cronHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 401,
            message: 'Unauthorized',
            data: { code: 'CRON_UNAUTHORIZED' },
        })
        mocks.isCronAuthorized.mockReturnValueOnce(false)
        await expect(cronHandler(makeEvent())).rejects.toMatchObject({
            statusCode: 401,
            message: '未授权',
            data: { code: 'CRON_UNAUTHORIZED' },
        })

        const en = await cronHandler(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(en.expire).toMatchObject({ status: 'fulfilled', value: { count: 0, message: 'Expired orders: 0' } })
        expect(en.cleanup).toMatchObject({ status: 'fulfilled', value: { count: 0, message: 'Deleted 0 invalid verification codes' } })
        expect(en.sync).toMatchObject({ status: 'fulfilled' })

        const zh = await cronHandler(makeEvent())
        expect(zh.expire).toMatchObject({ status: 'fulfilled', value: { count: 0, message: '已过期订单数: 0' } })
        expect(zh.cleanup).toMatchObject({ status: 'fulfilled', value: { count: 0, message: '已删除 0 条无效验证码' } })
    })

    it('后台验证码清理/Webhook 日志/审计日志消息与校验本地化', async () => {
        mocks.codeRepo.find.mockResolvedValueOnce([{ id: 'c1' }, { id: 'c2' }])
        mocks.codeRepo.remove.mockImplementationOnce(async (rows: any[]) => rows)
        const cleanedEn = await cleanupHandler(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(cleanedEn.statusCode).toBe(200)
        expect(cleanedEn.data).toEqual({ count: 2 })
        expect(cleanedEn.message).toBe('Deleted 2 invalid verification codes')
        expect(mocks.requireAdmin).toHaveBeenCalled()
        expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
            action: 'verification_code.cleanup',
            actorId: 'admin-1',
            metadata: { count: 2 },
        }))

        mocks.codeRepo.find.mockResolvedValueOnce([])
        const cleanedZh = await cleanupHandler(makeEvent())
        expect(cleanedZh.message).toBe('已删除 0 条无效验证码')
        expect(await cleanupVerificationCodes('en')).toMatchObject({ message: 'Deleted 0 invalid verification codes' })

        mocks.getQuery.mockReturnValueOnce({ page: '0', startDate: 'bad' })
        await expect(webhookLogsHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Page must be a number greater than or equal to 1, Invalid date format',
            data: expect.objectContaining({
                code: 'VALIDATION_ERROR',
                issues: [
                    expect.objectContaining({ path: ['page'], message: 'Page must be a number greater than or equal to 1' }),
                    expect.objectContaining({ path: ['startDate'], message: 'Invalid date format' }),
                ],
            }),
        })
        mocks.getQuery.mockReturnValueOnce({})
        const logs = await webhookLogsHandler(makeEvent())
        expect(logs.statusCode).toBe(200)
        expect(mocks.webhookLogRepo.findAndCount).toHaveBeenCalled()

        mocks.getQuery.mockReturnValueOnce({ page: '0', perPage: '101' })
        await expect(auditLogsHandler(makeEvent({ headers: { cookie: 'afdian_locale=en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Page must be a number greater than or equal to 1, Items per page must be between 1 and 100',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
        mocks.getQuery.mockReturnValueOnce({})
        const audit = await auditLogsHandler(makeEvent())
        expect(audit.statusCode).toBe(200)
        expect(mocks.auditLogRepo.findAndCount).toHaveBeenCalledWith(expect.objectContaining({ take: 20, skip: 0 }))
    })

    it('限流错误按语言本地化并带稳定 code', async () => {
        const uniqueEn = `/api/limit-test-en-${Date.now()}`
        const enEvent = { ...makeEvent({ headers: { 'accept-language': 'en' } }), path: uniqueEn }
        await rateLimit(enEvent, { window: 60_000, max: 1 })
        try {
            await rateLimit(enEvent, { window: 60_000, max: 1 })
            expect.unreachable('should throw')
        } catch (error: any) {
            expect(error.statusCode).toBe(429)
            expect(error.message).toBe('Too many requests, please try again later')
            expect(error.data).toMatchObject({ code: 'RATE_LIMITED' })
        }

        const uniqueZh = `/api/limit-test-zh-${Date.now()}`
        const zhEvent = { ...makeEvent(), path: uniqueZh }
        await rateLimit(zhEvent, { window: 60_000, max: 1 })
        try {
            await rateLimit(zhEvent, { window: 60_000, max: 1 })
            expect.unreachable('should throw')
        } catch (error: any) {
            expect(error.statusCode).toBe(429)
            expect(error.message).toBe('请求过于频繁，请稍后再试')
            expect(error.data).toMatchObject({ code: 'RATE_LIMITED' })
        }
    })
})
