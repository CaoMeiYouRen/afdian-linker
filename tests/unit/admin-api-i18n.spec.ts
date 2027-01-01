// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
    const planRepo = {
        findOneBy: vi.fn(async (): Promise<any> => null),
        create: vi.fn((value: any) => ({ ...value, id: 'plan-new' })),
        save: vi.fn(async (value: any) => value),
        remove: vi.fn(async (value: any) => value),
        findAndCount: vi.fn(async (): Promise<[any[], number]> => [[], 0]),
    }
    const userRepo = {
        findAndCount: vi.fn(async (): Promise<[any[], number]> => [[], 0]),
    }
    const codeRepo = {
        findAndCount: vi.fn(async (): Promise<[any[], number]> => [[], 0]),
    }
    return {
        planRepo,
        userRepo,
        codeRepo,
        requireAdmin: vi.fn(async () => ({ id: 'admin-1', role: 'ADMIN' })),
        getQuery: vi.fn((): Record<string, unknown> => ({})),
        getRouterParam: vi.fn((): string | undefined => 'plan-1'),
        audit: vi.fn(async () => undefined),
    }
})

vi.mock('h3', () => ({
    defineEventHandler: <T>(handler: T) => handler,
    readBody: (event: { body: unknown }) => event.body,
    getQuery: () => mocks.getQuery(),
    getRouterParam: () => mocks.getRouterParam(),
    createError: (input: { statusCode?: number, message?: string, data?: unknown }) => Object.assign(new Error(input.message), input),
}))

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => ({
        getRepository: (entity: any) => {
            if (entity?.name === 'Plan') {
                return mocks.planRepo
            }
            if (entity?.name === 'VerificationCode') {
                return mocks.codeRepo
            }
            return mocks.userRepo
        },
    }),
}))

vi.mock('@/server/utils/request', () => ({
    assertSameOrigin: vi.fn(),
}))

vi.mock('@/server/utils/audit', () => ({
    recordAuditLog: mocks.audit,
}))

vi.mock('@/server/entities/plan', () => ({
    Plan: class Plan {},
}))

vi.mock('@/server/entities/user', () => ({
    User: class User {},
    UserRole: { USER: 'USER', ADMIN: 'ADMIN' },
}))

vi.mock('@/server/entities/verification-code', () => ({
    VerificationCode: class VerificationCode {},
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('readBody', (event: { body: unknown }) => event.body)
vi.stubGlobal('getQuery', () => mocks.getQuery())
vi.stubGlobal('getRouterParam', () => mocks.getRouterParam())
vi.stubGlobal('requireAdmin', (...args: unknown[]) => mocks.requireAdmin(...(args as [])))

const { default: planCreateHandler } = await import('@/server/api/admin/plans/create.post')
const { default: planUpdateHandler } = await import('@/server/api/admin/plans/[id].put')
const { default: planDeleteHandler } = await import('@/server/api/admin/plans/[id].delete')
const { default: adminUsersHandler } = await import('@/server/api/admin/users.get')
const { default: verificationCodesHandler } = await import('@/server/api/admin/verification-codes.get')

function makeEvent(options: { body?: unknown, query?: Record<string, unknown>, headers?: Record<string, string> } = {}) {
    const headers = options.headers || {}
    return {
        body: options.body,
        query: options.query || {},
        node: { req: { headers, url: '/' }, res: { setHeader: vi.fn(), getHeader: vi.fn() } },
        headers: new Headers(headers),
    } as any
}

describe('后台方案/用户/验证码 API 本地化', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.getQuery.mockReturnValue({})
        mocks.getRouterParam.mockReturnValue('plan-1')
        mocks.planRepo.findOneBy.mockResolvedValue(null)
        mocks.planRepo.findAndCount.mockResolvedValue([[], 0])
        mocks.userRepo.findAndCount.mockResolvedValue([[], 0])
        mocks.codeRepo.findAndCount.mockResolvedValue([[], 0])
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('后台方案创建/更新校验与错误消息本地化并保持状态码', async () => {
        await expect(planCreateHandler(makeEvent({ body: {}, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Channel plan ID is required, Plan title is required, Amount must be greater than 0',
            data: expect.objectContaining({
                code: 'VALIDATION_ERROR',
                issues: [
                    expect.objectContaining({ path: ['channelPlanId'], message: 'Channel plan ID is required' }),
                    expect.objectContaining({ path: ['title'], message: 'Plan title is required' }),
                    expect.objectContaining({ path: ['amount'], message: 'Amount must be greater than 0' }),
                ],
            }),
        })
        await expect(planCreateHandler(makeEvent({
            body: {
                channelPlanId: 'cp-1',
                title: 'Monthly',
                amount: 10,
                currency: 'X'.repeat(11),
                productType: 2,
                month: 37,
                discount: 11,
                enabled: 'yes',
            },
            headers: { cookie: 'afdian_locale=en' },
        }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Currency is required and must be at most 10 characters, Invalid product type, Months must be between 0 and 36, Discount must be between 0 and 10, Value must be a boolean',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
        const created = await planCreateHandler(makeEvent({
            body: { channelPlanId: 'cp-1', title: 'Monthly', amount: 10 },
        }))
        expect(created.statusCode).toBe(200)
        expect(mocks.planRepo.create).toHaveBeenCalledWith(expect.objectContaining({
            channelPlanId: 'cp-1',
            title: 'Monthly',
            amount: '10.00',
        }))
        expect(mocks.requireAdmin).toHaveBeenCalled()
        expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
            action: 'plan.create',
            actorId: 'admin-1',
            metadata: expect.objectContaining({ planId: 'plan-new', title: 'Monthly' }),
        }))

        await expect(planUpdateHandler(makeEvent({ body: { amount: -1 }, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Amount must be greater than 0',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
        await expect(planUpdateHandler(makeEvent({ body: {}, headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 404,
            message: 'Plan not found',
            data: { code: 'ADMIN_PLAN_NOT_FOUND' },
        })
        mocks.planRepo.findOneBy.mockResolvedValueOnce({ id: 'plan-1', title: 'Old' })
        const updated = await planUpdateHandler(makeEvent({ body: { title: 'New' } }))
        expect(updated.statusCode).toBe(200)
        expect(mocks.planRepo.save).toHaveBeenCalledWith(expect.objectContaining({ id: 'plan-1', title: 'New' }))
        expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
            action: 'plan.update',
            metadata: expect.objectContaining({ planId: 'plan-1', changedFields: ['title'] }),
        }))
    })

    it('后台方案删除错误与成功消息本地化', async () => {
        await expect(planDeleteHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 404,
            message: 'Plan not found',
            data: { code: 'ADMIN_PLAN_NOT_FOUND' },
        })
        await expect(planDeleteHandler(makeEvent())).rejects.toMatchObject({
            statusCode: 404,
            message: '方案不存在',
            data: { code: 'ADMIN_PLAN_NOT_FOUND' },
        })
        mocks.planRepo.findOneBy.mockResolvedValueOnce({ id: 'plan-1', title: 'Old' })
        const en = await planDeleteHandler(makeEvent({ headers: { 'accept-language': 'en' } }))
        expect(en.message).toBe('Plan deleted successfully')
        mocks.planRepo.findOneBy.mockResolvedValueOnce({ id: 'plan-1', title: 'Old' })
        const zh = await planDeleteHandler(makeEvent())
        expect(zh.message).toBe('方案删除成功')
        expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
            action: 'plan.delete',
            metadata: expect.objectContaining({ planId: 'plan-1' }),
        }))
    })

    it('后台用户列表与验证码列表校验错误本地化', async () => {
        mocks.getQuery.mockReturnValueOnce({ page: '0', role: 'BAD', email: 'bad' })
        await expect(adminUsersHandler(makeEvent({ headers: { 'accept-language': 'en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Page must be a number greater than or equal to 1, Invalid user role, Invalid email format',
            data: expect.objectContaining({
                code: 'VALIDATION_ERROR',
                issues: [
                    expect.objectContaining({ path: ['page'], message: 'Page must be a number greater than or equal to 1' }),
                    expect.objectContaining({ path: ['role'], message: 'Invalid user role' }),
                    expect.objectContaining({ path: ['email'], message: 'Invalid email format' }),
                ],
            }),
        })
        mocks.getQuery.mockReturnValueOnce({})
        const users = await adminUsersHandler(makeEvent())
        expect(users.statusCode).toBe(200)
        expect(mocks.userRepo.findAndCount).toHaveBeenCalled()

        mocks.getQuery.mockReturnValueOnce({ perPage: '101', sort: 'bad' })
        await expect(verificationCodesHandler(makeEvent({ headers: { cookie: 'afdian_locale=en' } }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Items per page must be between 1 and 100, Invalid sort field',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
        mocks.getQuery.mockReturnValueOnce({})
        const codes = await verificationCodesHandler(makeEvent())
        expect(codes.statusCode).toBe(200)
        expect(mocks.codeRepo.findAndCount).toHaveBeenCalledWith(expect.objectContaining({ take: 20, skip: 0 }))
    })
})
