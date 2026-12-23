import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { createApiResponse } from '@/server/types/api'
import { requireAdmin } from '@/server/utils/auth'
import { assertSameOrigin } from '@/server/utils/request'
import { recordAuditLog } from '@/server/utils/audit'
import { revokeUserSessions } from '@/server/utils/session'
import { createLocalizedError, createLocalizedValidationError, translateServer } from '@/server/utils/i18n'

const schema = z.object({
    banned: z.boolean({ error: 'validation.booleanInvalid' }),
    reason: z.string({ error: 'validation.invalidInput' }).max(255, 'validation.reasonTooLong').optional().nullable(),
    expiresAt: z.string({ error: 'validation.dateInvalid' }).datetime('validation.dateInvalid').optional().nullable(),
})

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const actor = await requireAdmin(event)
    const userId = getRouterParam(event, 'id')
    if (!userId) {
        throw createLocalizedError(event, 400, 'ADMIN_USER_ID_REQUIRED', 'errors.ADMIN_USER_ID_REQUIRED')
    }
    let body: z.infer<typeof schema>
    try {
        body = schema.parse(await readBody(event))
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
    const dataSource = await getDataSource()
    const repo = dataSource.getRepository(User)
    const target = await repo.findOneBy({ id: userId })
    if (!target) {
        throw createLocalizedError(event, 404, 'ADMIN_USER_NOT_FOUND', 'errors.ADMIN_USER_NOT_FOUND')
    }
    if (target.id === actor.id) {
        throw createLocalizedError(event, 400, 'ADMIN_CANNOT_BAN_SELF', 'errors.ADMIN_CANNOT_BAN_SELF')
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
    return createApiResponse({ id: target.id, banned: body.banned }, 200, translateServer(event, body.banned ? 'errors.ADMIN_USER_BANNED' : 'errors.ADMIN_USER_UNBANNED'))
})
