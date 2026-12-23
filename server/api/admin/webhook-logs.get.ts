import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { WebhookLog } from '@/server/entities/webhook-log'
import { webhookLogQuerySchema, queryWebhookLogs } from '@/server/utils/query/webhook-log'
import { createPaginatedResponse } from '@/server/types/pagination'
import { createLocalizedValidationError } from '@/server/utils/i18n'

export default defineEventHandler(async (event) => {
    await requireAdmin(event)
    try {
        const query = await webhookLogQuerySchema.parseAsync(getQuery(event))
        const dataSource = await getDataSource()
        const logRepo = dataSource.getRepository(WebhookLog)

        const result = await queryWebhookLogs(logRepo, query)
        return createPaginatedResponse(result.items, result.pagination)
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
