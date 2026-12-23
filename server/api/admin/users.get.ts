import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { userQuerySchema, queryUsers } from '@/server/utils/query/user'
import { createPaginatedResponse } from '@/server/types/pagination'
import { createLocalizedValidationError } from '@/server/utils/i18n'

export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    try {
        const query = await userQuerySchema.parseAsync(getQuery(event))
        const dataSource = await getDataSource()
        const userRepo = dataSource.getRepository(User)

        const result = await queryUsers(userRepo, query)
        return createPaginatedResponse(result.items, result.pagination)
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
