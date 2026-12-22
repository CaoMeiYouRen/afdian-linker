import { assertSameOrigin } from '@/server/utils/request'

const MUTATING_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH'])

export default defineEventHandler((event) => {
    if (!event.path?.startsWith('/api')) {
        return
    }
    if (!MUTATING_METHODS.has((event.method || 'GET').toUpperCase())) {
        return
    }
    assertSameOrigin(event)
})
