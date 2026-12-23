export const APP_LOCALES = ['zh-CN', 'en'] as const
export type AppLocaleCode = typeof APP_LOCALES[number]

export function stripLocalePrefix(rawPath: string): { locale: AppLocaleCode, path: string } {
    const path = rawPath || '/'
    if (path === '/en') {
        return { locale: 'en', path: '/' }
    }
    if (path.startsWith('/en/')) {
        return { locale: 'en', path: path.slice(3) || '/' }
    }
    return { locale: 'zh-CN', path }
}

export function localizePath(locale: AppLocaleCode, path: string): string {
    if (!path) {
        return locale === 'en' ? '/en' : '/'
    }
    const normalized = path.startsWith('/') ? path : `/${path}`
    if (locale !== 'en') {
        return normalized
    }
    if (normalized === '/') {
        return '/en'
    }
    if (normalized === '/en' || normalized.startsWith('/en/')) {
        return normalized
    }
    return `/en${normalized}`
}

export function isLocalizedAdminPath(path: string): boolean {
    const { path: stripped } = stripLocalePrefix(path.toLowerCase())
    return stripped === '/admin' || stripped.startsWith('/admin/')
}
