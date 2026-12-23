import { z } from 'zod'
import { checkDBHealth } from '@/server/utils/database'
import { createApiResponse } from '@/server/types/api'
import { createLocalizedValidationError, translateServer } from '@/server/utils/i18n'

const schema = z.object({
    deep: z.enum(['true', 'false'], { error: 'validation.deepInvalid' }).default('false').optional(),
}, { error: 'validation.unknownField' }).strict()

export default defineEventHandler(async (event) => {
    try {
        const query = schema.parse(getQuery(event))
        const checks: Record<string, string> = {
            server: 'healthy',
        }

        // 仅在请求深度检查时验证数据库
        if (query.deep === 'true') {
            checks.database = await checkDBHealth() ? 'healthy' : 'unhealthy'
        }

        return createApiResponse({
            checks,
            timestamp: new Date().toISOString(),
        }, 200, translateServer(event, 'errors.HEALTH_OK'))
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
