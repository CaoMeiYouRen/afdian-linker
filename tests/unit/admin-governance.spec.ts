// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
    const users = new Map<string, any>()
    const repo = {
        findOneBy: vi.fn(async (where: { id: string }) => users.get(where.id) ?? null),
        update: vi.fn(async (where: string | { id: string }, data: Record<string, unknown>) => {
            const id = typeof where === 'string' ? where : where.id
            const user = users.get(id)
            if (user) {
                users.set(id, { ...user, ...data })
            }
        }),
        countBy: vi.fn(async (where: { role: string }) => [...users.values()].filter((user) => user.role === where.role).length),
    }
    return {
        users,
        repo,
        actor: { id: 'admin-1', role: 'ADMIN' },
        revoke: vi.fn(),
        audit: vi.fn(),
    }
})

vi.mock('h3', () => ({
    defineEventHandler: <T>(handler: T) => handler,
    readBody: (event: { body: unknown }) => event.body,
    createError: (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input),
    getRouterParam: (event: { params?: Record<string, string> }, key: string) => event.params?.[key],
}))

vi.mock('@/server/utils/database', () => ({
    getDataSource: async () => ({ getRepository: () => mocks.repo }),
}))

vi.mock('@/server/utils/auth', () => ({
    requireAdmin: vi.fn(async () => mocks.actor),
}))

vi.mock('@/server/utils/request', () => ({
    assertSameOrigin: vi.fn(),
}))

vi.mock('@/server/utils/audit', () => ({
    recordAuditLog: mocks.audit,
}))

vi.mock('@/server/utils/session', () => ({
    revokeUserSessions: mocks.revoke,
    SESSION_KEY: 'auth_session',
    setAuthSession: vi.fn(),
    clearAuthSession: vi.fn(),
}))

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('createError', (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input))
vi.stubGlobal('readBody', (event: { body: unknown }) => event.body)
vi.stubGlobal('getRouterParam', (event: { params?: Record<string, string> }, key: string) => event.params?.[key])

const { default: roleHandler } = await import('@/server/api/admin/users/[id]/role.put')
const { default: banHandler } = await import('@/server/api/admin/users/[id]/ban.post')

function makeEvent(body: unknown, id = 'target-1') {
    return {
        body,
        params: { id },
        node: { req: { headers: {} } },
    } as any
}

describe('T1b 管理员账号治理', () => {
    beforeEach(() => {
        mocks.users.clear()
        vi.clearAllMocks()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
        vi.stubGlobal('createError', (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input))
        vi.stubGlobal('readBody', (event: { body: unknown }) => event.body)
        vi.stubGlobal('getRouterParam', (event: { params?: Record<string, string> }, key: string) => event.params?.[key])
        vi.stubGlobal('getRouterParam', (event: { params?: Record<string, string> }, key: string) => event.params?.[key])
    })

    it('角色更新写入审计且禁止修改自己角色', async () => {
        mocks.users.set('target-1', { id: 'target-1', role: 'USER', username: 'target' })
        const result = await roleHandler(makeEvent({ role: 'ADMIN' }))
        expect(result.statusCode).toBe(200)
        expect(mocks.users.get('target-1').role).toBe('ADMIN')
        expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
            action: 'user.role.update',
            actorId: 'admin-1',
            targetUserId: 'target-1',
        }))

        mocks.users.set('admin-1', { id: 'admin-1', role: 'ADMIN' })
        await expect(roleHandler(makeEvent({ role: 'USER' }, 'admin-1'))).rejects.toMatchObject({ statusCode: 400 })
    })

    it('不能移除最后一个管理员', async () => {
        mocks.users.set('admin-2', { id: 'admin-2', role: 'ADMIN' })
        await expect(roleHandler(makeEvent({ role: 'USER' }, 'admin-2'))).rejects.toMatchObject({
            statusCode: 400,
            message: '不能移除最后一个管理员',
        })
        expect(mocks.users.get('admin-2').role).toBe('ADMIN')
    })

    it('封禁/解封用户并吊销会话、写入审计', async () => {
        mocks.users.set('target-1', { id: 'target-1', role: 'USER', banned: false })
        const banned = await banHandler(makeEvent({ banned: true, reason: 'spam', expiresAt: null }))
        expect(banned.statusCode).toBe(200)
        expect(mocks.users.get('target-1')).toMatchObject({ banned: true, banReason: 'spam' })
        expect(mocks.revoke).toHaveBeenCalledWith('target-1')
        expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
            action: 'user.ban',
            actorId: 'admin-1',
            targetUserId: 'target-1',
        }))

        const unbanned = await banHandler(makeEvent({ banned: false }))
        expect(unbanned.statusCode).toBe(200)
        expect(mocks.users.get('target-1')).toMatchObject({ banned: false, banReason: null, banExpires: null })
        expect(mocks.audit).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ action: 'user.unban' }))
    })

    it('禁止管理员封禁自己', async () => {
        mocks.users.set('admin-1', { id: 'admin-1', role: 'ADMIN' })
        await expect(banHandler(makeEvent({ banned: true }, 'admin-1'))).rejects.toMatchObject({ statusCode: 400 })
        expect(mocks.revoke).not.toHaveBeenCalled()
    })
})
