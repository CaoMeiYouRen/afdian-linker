import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { Plan } from '@/server/entities/plan'
import { createPaginatedResponse } from '@/server/types/pagination'
import { createLocalizedValidationError } from '@/server/utils/i18n'
import { planQuerySchema, queryPlans } from '@/server/utils/query/plan'

export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    try {
        const query = await planQuerySchema.parseAsync(getQuery(event))
        const dataSource = await getDataSource()
        const planRepository = dataSource.getRepository(Plan)

        const result = await queryPlans(planRepository, query)
        return createPaginatedResponse(result.items, result.pagination)
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
