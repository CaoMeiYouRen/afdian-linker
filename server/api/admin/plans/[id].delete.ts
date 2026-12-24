import { getDataSource } from '@/server/utils/database'
import { Plan } from '@/server/entities/plan'
import { createApiResponse } from '@/server/types/api'
import { assertSameOrigin } from '@/server/utils/request'
import { createLocalizedError, translateServer } from '@/server/utils/i18n'
import { recordAuditLog } from '@/server/utils/audit'

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const actor = await requireAdmin(event)
    const planId = getRouterParam(event, 'id')
    const dataSource = await getDataSource()
    const planRepository = dataSource.getRepository(Plan)
    const plan = await planRepository.findOneBy({ id: planId })
    if (!plan) {
        throw createLocalizedError(event, 404, 'ADMIN_PLAN_NOT_FOUND', 'errors.ADMIN_PLAN_NOT_FOUND')
    }
    await planRepository.remove(plan)
    await recordAuditLog(event, {
        action: 'plan.delete',
        actorId: actor.id,
        metadata: { planId: plan.id, title: plan.title },
    })
    return createApiResponse({ success: true }, 200, translateServer(event, 'errors.ADMIN_PLAN_DELETED'))
})
