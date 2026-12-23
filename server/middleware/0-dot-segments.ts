import { hasDotSegment } from '@/server/utils/path'
import { createLocalizedError } from '@/server/utils/i18n'

// 在其它中间件之前拒绝含点段的请求，避免 Nuxt 页面路由解析点段后绕过路径门禁
// 参考 GHSA-9v7c-q64q-vv33
export default defineEventHandler((event) => {
    if (hasDotSegment(event.path)) {
        throw createLocalizedError(event, 404, 'PAGE_NOT_FOUND', 'errors.PAGE_NOT_FOUND')
    }
})
