import { createApiResponse } from '@/server/types/api'
import { translateServer } from '@/server/utils/i18n'

export default defineEventHandler(async (event) => createApiResponse({
    version: '1.0.0',
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
}, 200, translateServer(event, 'errors.API_SERVICE_RUNNING')))
