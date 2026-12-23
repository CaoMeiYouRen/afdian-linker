import { publicPaths } from '@/utils/public-paths'
import { isLocalizedAdminPath, localizePath, stripLocalePrefix } from '@/utils/i18n-path'

export default defineNuxtRouteMiddleware(async (to) => {

    // 只在客户端执行，避免SSR重复请求
    // if (import.meta.server) {
    //     return true
    // }

    const runtimeConfig = useRuntimeConfig()
    const { locale, path: localeStrippedPath } = stripLocalePrefix(to.path)
    if (runtimeConfig.public?.i18nEnabled === false && to.path !== localeStrippedPath) {
        const queryIndex = to.fullPath.indexOf('?')
        const search = queryIndex >= 0 ? to.fullPath.slice(queryIndex) : ''
        return navigateTo(`${localeStrippedPath}${search}`)
    }

    // 白名单路径（剥离 locale 前缀后判断）
    if (publicPaths.some((path) => localeStrippedPath === path)) {
        return true
    }

    const userStore = useUserStore()

    // 检查用户是否登录
    if (!userStore.isLoggedIn) {
        await userStore.fetchUserInfo()
    }
    // 重定向到登录页面（保留语言前缀）
    if (!userStore.isLoggedIn && !localeStrippedPath.startsWith('/login')) {
        return navigateTo(localizePath(locale, '/login'))
    }
    // 如果访问管理界面，检查用户是否为管理员（大小写不敏感）
    if (!userStore.isAdmin && isLocalizedAdminPath(localeStrippedPath)) {
        // 如果不是管理员，拒绝访问
        return false
    }
    // 如果是管理员，允许访问
    return true
})
