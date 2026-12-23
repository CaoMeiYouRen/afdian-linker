function normalizeDetectedLocale(value: string): 'zh-CN' | 'en' {
    const normalized = value.trim().toLowerCase()
    if (normalized === 'en' || normalized.startsWith('en-')) {
        return 'en'
    }
    return 'zh-CN'
}

export default defineI18nLocaleDetector((event, config) => {
    const query = tryQueryLocale(event, { lang: '' })
    if (query) {
        return normalizeDetectedLocale(query.toString())
    }

    const cookie = tryCookieLocale(event, { lang: '', name: 'afdian_locale' })
    if (cookie) {
        return normalizeDetectedLocale(cookie.toString())
    }

    const header = tryHeaderLocale(event, { lang: '' })
    if (header) {
        return normalizeDetectedLocale(header.toString())
    }

    return normalizeDetectedLocale(String(config.defaultLocale || 'zh-CN'))
})
