import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { createApiResponse } from '@/server/types/api'
import { requireAdmin } from '@/server/utils/auth'
import { assertSameOrigin } from '@/server/utils/request'
import { recordAuditLog } from '@/server/utils/audit'
import { revokeUserSessions } from '@/server/utils/session'

const schema = z.object({
    banned: z.boolean(),
    reason: z.string().max(255).optional().nullable(),
    expiresAt: z.string().datetime().optional().nullable(),
})

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const actor = await requireAdmin(event)
    const userId = getRouterParam(event, 'id')
    if (!userId) {
        throw createError({ statusCode: 400, message: '用户 ID 不能为空' })
    }
    const body = schema.parse(await readBody(event))
    const dataSource = await getDataSource()
    const repo = dataSource.getRepository(User)
    const target = await repo.findOneBy({ id: userId })
    if (!target) {
        throw createError({ statusCode: 404, message: '用户不存在' })
    }
    if (target.id === actor.id) {
        throw createError({ statusCode: 400, message: '不能封禁自己' })
    }
    const expiresAt = body.banned && body.expiresAt ? new Date(body.expiresAt) : null
    await repo.update(target.id, {
        banned: body.banned,
        banReason: body.banned ? (body.reason || null) : null,
        banExpires: expiresAt,
    })
    if (body.banned) {
        await revokeUserSessions(target.id)
    }
    await recordAuditLog(event, {
        action: body.banned ? 'user.ban' : 'user.unban',
        actorId: actor.id,
        targetUserId: target.id,
        metadata: { reason: body.reason || null, expiresAt: expiresAt?.toISOString() || null },
    })
    return createApiResponse({ id: target.id, banned: body.banned }, 200, body.banned ? '用户已封禁' : '用户已解封')
})
