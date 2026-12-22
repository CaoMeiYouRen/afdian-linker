import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User, UserRole } from '@/server/entities/user'
import { createApiResponse } from '@/server/types/api'
import { requireAdmin } from '@/server/utils/auth'
import { assertSameOrigin } from '@/server/utils/request'
import { recordAuditLog } from '@/server/utils/audit'

const schema = z.object({
    role: z.enum([UserRole.USER, UserRole.ADMIN]),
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
        throw createError({ statusCode: 400, message: '不能修改自己的角色' })
    }
    if (target.role === UserRole.ADMIN && body.role !== UserRole.ADMIN) {
        const adminCount = await repo.countBy({ role: UserRole.ADMIN })
        if (adminCount <= 1) {
            throw createError({ statusCode: 400, message: '不能移除最后一个管理员' })
        }
    }
    await repo.update(target.id, { role: body.role })
    await recordAuditLog(event, {
        action: 'user.role.update',
        actorId: actor.id,
        targetUserId: target.id,
        metadata: { from: target.role, to: body.role },
    })
    return createApiResponse({ id: target.id, role: body.role }, 200, '角色更新成功')
})
