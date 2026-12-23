import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User, UserRole } from '@/server/entities/user'
import { createApiResponse } from '@/server/types/api'
import { requireAdmin } from '@/server/utils/auth'
import { assertSameOrigin } from '@/server/utils/request'
import { recordAuditLog } from '@/server/utils/audit'
import { createLocalizedError, createLocalizedValidationError, translateServer } from '@/server/utils/i18n'

const schema = z.object({
    role: z.enum([UserRole.USER, UserRole.ADMIN], { error: 'validation.roleInvalid' }),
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
        throw createLocalizedError(event, 400, 'ADMIN_CANNOT_CHANGE_OWN_ROLE', 'errors.ADMIN_CANNOT_CHANGE_OWN_ROLE')
    }
    if (target.role === UserRole.ADMIN && body.role !== UserRole.ADMIN) {
        const adminCount = await repo.countBy({ role: UserRole.ADMIN })
        if (adminCount <= 1) {
            throw createLocalizedError(event, 400, 'ADMIN_CANNOT_REMOVE_LAST_ADMIN', 'errors.ADMIN_CANNOT_REMOVE_LAST_ADMIN')
        }
    }
    await repo.update(target.id, { role: body.role })
    await recordAuditLog(event, {
        action: 'user.role.update',
        actorId: actor.id,
        targetUserId: target.id,
        metadata: { from: target.role, to: body.role },
    })
    return createApiResponse({ id: target.id, role: body.role }, 200, translateServer(event, 'errors.ADMIN_ROLE_UPDATED'))
})
