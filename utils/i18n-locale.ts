export type AppLocale = 'zh-CN' | 'en'
export type CaomeiAppLocale = 'zh-CN' | 'en-US'

export function normalizeAppLocale(value: unknown, fallback: AppLocale = 'zh-CN'): AppLocale {
    if (typeof value !== 'string') {
        return fallback
    }
    const normalized = value.trim().toLowerCase()
    if (normalized === 'en' || normalized.startsWith('en-')) {
        return 'en'
    }
    if (normalized === 'zh' || normalized.startsWith('zh-')) {
        return 'zh-CN'
    }
    return fallback
}

export function toCaomeiLocale(locale: AppLocale): CaomeiAppLocale {
    return locale === 'en' ? 'en-US' : 'zh-CN'
}

export function toI18nLocale(value: unknown): AppLocale {
    return normalizeAppLocale(value)
}
