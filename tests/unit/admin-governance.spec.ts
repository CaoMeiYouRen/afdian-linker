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

function makeEvent(body: unknown, id = 'target-1', headers: Record<string, string> = {}) {
    return {
        body,
        params: { id },
        node: { req: { headers } },
        headers: new Headers(headers),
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
    it('角色与封禁接口按请求语言本地化成功/错误/校验消息并带稳定 code', async () => {
        mocks.users.set('target-1', { id: 'target-1', role: 'USER', username: 'target' })
        const roleEn = await roleHandler(makeEvent({ role: 'ADMIN' }, 'target-1', { 'accept-language': 'en' }))
        expect(roleEn.statusCode).toBe(200)
        expect(roleEn.message).toBe('Role updated successfully')

        mocks.users.set('admin-1', { id: 'admin-1', role: 'ADMIN' })
        await expect(roleHandler(makeEvent({ role: 'USER' }, 'admin-1', { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'You cannot change your own role',
            data: { code: 'ADMIN_CANNOT_CHANGE_OWN_ROLE' },
        })
        mocks.users.clear()
        mocks.users.set('admin-2', { id: 'admin-2', role: 'ADMIN' })
        await expect(roleHandler(makeEvent({ role: 'USER' }, 'admin-2', { cookie: 'afdian_locale=en' }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'You cannot remove the last administrator',
            data: { code: 'ADMIN_CANNOT_REMOVE_LAST_ADMIN' },
        })
        await expect(roleHandler(makeEvent({ role: 'SUPER' }, 'target-1', { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Invalid user role',
            data: expect.objectContaining({
                code: 'VALIDATION_ERROR',
                issues: [expect.objectContaining({ path: ['role'], message: 'Invalid user role' })],
            }),
        })
        await expect(roleHandler(makeEvent({ role: 'USER' }, '', { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'User ID is required',
            data: { code: 'ADMIN_USER_ID_REQUIRED' },
        })
        await expect(roleHandler(makeEvent({ role: 'USER' }, 'missing', { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 404,
            message: 'User not found',
            data: { code: 'ADMIN_USER_NOT_FOUND' },
        })

        mocks.users.set('target-1', { id: 'target-1', role: 'USER', banned: false })
        const banEn = await banHandler(makeEvent({ banned: true, reason: 'spam', expiresAt: null }, 'target-1', { 'accept-language': 'en' }))
        expect(banEn.message).toBe('User banned')
        const unbanEn = await banHandler(makeEvent({ banned: false }, 'target-1', { cookie: 'afdian_locale=en' }))
        expect(unbanEn.message).toBe('User unbanned')

        mocks.users.set('admin-1', { id: 'admin-1', role: 'ADMIN' })
        await expect(banHandler(makeEvent({ banned: true }, 'admin-1', { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'You cannot ban yourself',
            data: { code: 'ADMIN_CANNOT_BAN_SELF' },
        })
        await expect(banHandler(makeEvent({ banned: true }, 'missing', { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 404,
            message: 'User not found',
            data: { code: 'ADMIN_USER_NOT_FOUND' },
        })
        await expect(banHandler(makeEvent({
            banned: 'yes',
            reason: 'x'.repeat(256),
            expiresAt: 'not-a-date',
        }, 'target-1', { 'accept-language': 'en' }))).rejects.toMatchObject({
            statusCode: 400,
            message: 'Value must be a boolean, Ban reason must be at most 255 characters, Invalid date format',
            data: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        })
    })

})
