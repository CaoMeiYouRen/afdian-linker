import { getBetterAuthSession, isUserBanned, toSessionUser, type AuthSessionUser } from '@/server/utils/auth-session'
import { clearAuthSession } from '@/server/utils/session'
import { isAdminRequestPath, isPathWithin, normalizeRequestPath, stripLocalePathPrefix } from '@/server/utils/path'
import { localizePath, stripLocalePrefix } from '@/utils/i18n-path'
import { UserRole } from '@/types/user'
import { publicPaths } from '@/utils/public-paths'
import { createLocalizedError } from '@/server/utils/i18n'

export default defineEventHandler(async (event) => {
    const url = new URL(`http://${process.env.NUXT_HOST || process.env.NITRO_HOST || process.env.HOST || 'localhost'}${event.node.req.url}`)
    event.context.url = url
    // 统一使用归一化路径做门禁，避免点段、编码与大小写绕过
    const path = normalizeRequestPath(event.path)
    event.context.path = path
    event.context.rawPath = event.path
    const localeStrippedPath = stripLocalePathPrefix(path)
    const i18nEnabled = (process.env.NUXT_PUBLIC_I18N_ENABLED ?? 'true') !== 'false'
    const rawReqUrl = event.node?.req?.url || path
    const queryIndex = rawReqUrl.indexOf('?')
    const rawSearch = queryIndex >= 0 ? rawReqUrl.slice(queryIndex) : ''
    if (!i18nEnabled && path !== localeStrippedPath) {
        return sendRedirect(event, `${localeStrippedPath}${rawSearch}`, 302)
    }
    if (i18nEnabled && path === '/' && !(event.node?.req?.headers?.cookie || '').includes('afdian_locale=')) {
        const acceptLanguage = String(event.node?.req?.headers?.['accept-language'] || '')
        if (/^en\b/i.test(acceptLanguage)) {
            return sendRedirect(event, `/en${rawSearch}`, 302)
        }
    }
    if (path === '/') { // 首页路由直接放通
        return
    }
    if (path.startsWith('/__nuxt')) { // nuxt 内部页面直接放通
        return
    }
    if (path.startsWith('/_nuxt')) { // 静态资源路由直接放通
        return
    }
    if (isPathWithin(path, '/_i18n')) { // i18n 消息路由直接放通
        return
    }
    if (isPathWithin(path, '/api/public')) { // 公共 API 路由直接放通
        return
    }
    if (publicPaths.some((publicPath) => isPathWithin(localeStrippedPath, publicPath))) { // 公共路由直接放通（兼容 locale 前缀）
        return
    }
    let session: AuthSessionUser | null = null
    try {
        const result = await getBetterAuthSession(event)
        if (result?.user) {
            session = toSessionUser(result.user)
        }
    } catch (error) {
        console.error('读取会话失败:', error)
    }
    if (session && isUserBanned(session)) {
        await clearAuthSession(event)
        session = null
        if (path.startsWith('/api')) {
            throw createLocalizedError(event, 403, 'AUTH_ACCOUNT_BANNED', 'errors.AUTH_ACCOUNT_BANNED')
        }
        return sendRedirect(event, `${localizePath(stripLocalePrefix(path).locale, '/login')}?error=account_banned`, 302)
    }
    if (!session) {
        // 区分 API 请求和页面请求
        if (path.startsWith('/api')) {
            throw createLocalizedError(event, 401, 'AUTH_NEED_LOGIN', 'errors.AUTH_NEED_LOGIN')
        } else if (!isPathWithin(localeStrippedPath.toLowerCase(), '/login')) { // 页面请求重定向到登录页（保留 locale）
            return sendRedirect(event, localizePath(stripLocalePrefix(path).locale, '/login'), 302)
        } else {
            // 如果是登录页，直接返回
            return
        }
    }
    event.context.auth = session
    // 管理员路由权限验证（大小写不敏感，避免页面路由大小写不敏感匹配导致绕过）
    if (isAdminRequestPath(path) && session.role !== UserRole.ADMIN) {
        throw createLocalizedError(event, 403, 'AUTH_FORBIDDEN_ADMIN', 'errors.AUTH_FORBIDDEN_ADMIN')
    }
})
