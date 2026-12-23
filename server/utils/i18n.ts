import { createError, type H3Event } from 'h3'
import { enUSMessages, zhCNMessages } from './i18n-messages'

const zhCN = zhCNMessages as unknown as MessageTree
const enUS = enUSMessages as unknown as MessageTree

export type AppLocale = 'zh-CN' | 'en'
type MessageTree = Record<string, unknown>
type MessageParams = Record<string, string | number>

const messages: Record<AppLocale, MessageTree> = {
    'zh-CN': zhCN,
    en: enUS,
}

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

export function getMessage(locale: AppLocale, key: string, params: MessageParams = {}): string {
    let current: unknown = messages[normalizeAppLocale(locale)]
    for (const segment of key.split('.')) {
        if (!current || typeof current !== 'object' || !(segment in current)) {
            return key
        }
        current = (current as MessageTree)[segment]
    }
    if (typeof current !== 'string') {
        return key
    }
    return current.replace(/\{(\w+)\}/g, (_, name: string) => {
        const value = params[name]
        return value === undefined ? `{${name}}` : String(value)
    })
}

function getEventHeader(event: H3Event, name: string): string | undefined {
    if (!event) {
        return undefined
    }
    const nodeHeaders = (event as unknown as { node?: { req?: { headers?: Record<string, string | string[] | undefined> } } }).node?.req?.headers
    const value = nodeHeaders?.[name] ?? nodeHeaders?.[name.toLowerCase()]
    if (Array.isArray(value)) {
        return value[0]
    }
    if (typeof value === 'string') {
        return value
    }
    const webHeader = (event as unknown as { headers?: Headers }).headers?.get?.(name)
    return webHeader || undefined
}

function getEventQuery(event: H3Event): Record<string, unknown> {
    if (!event) {
        return {}
    }
    const rawUrl = (event as unknown as { node?: { req?: { url?: string } } }).node?.req?.url || (event as unknown as { path?: string }).path || '/'
    try {
        return Object.fromEntries(new URL(rawUrl, 'http://localhost').searchParams.entries())
    } catch {
        return {}
    }
}

export function getRequestLocale(event: H3Event): AppLocale {
    const query = getEventQuery(event)
    if (query.lang || query.locale) {
        return normalizeAppLocale(query.lang || query.locale)
    }

    const cookieHeader = getEventHeader(event, 'cookie') || ''
    const cookieMatch = cookieHeader.match(/(?:^|;\s*)afdian_locale=([^;]+)/i)
    if (cookieMatch?.[1]) {
        try {
            return normalizeAppLocale(decodeURIComponent(cookieMatch[1]))
        } catch {
            return normalizeAppLocale(cookieMatch[1])
        }
    }

    return normalizeAppLocale(getEventHeader(event, 'accept-language'))
}

export function getWebRequestLocale(request?: Request): AppLocale {
    if (!request) {
        return 'zh-CN'
    }
    try {
        const url = request.url ? new URL(request.url) : null
        const queryLocale = url?.searchParams.get('lang') || url?.searchParams.get('locale')
        if (queryLocale) {
            return normalizeAppLocale(queryLocale)
        }
    } catch {
        // 忽略非法 URL，继续读取请求头
    }
    const headers = request.headers
    const cookie = headers?.get?.('cookie') || ''
    const cookieMatch = cookie.match(/(?:^|;\s*)afdian_locale=([^;]+)/i)
    if (cookieMatch?.[1]) {
        try {
            return normalizeAppLocale(decodeURIComponent(cookieMatch[1]))
        } catch {
            return normalizeAppLocale(cookieMatch[1])
        }
    }
    return normalizeAppLocale(headers?.get?.('accept-language'))
}

export function translateServer(event: H3Event, key: string, params: MessageParams = {}): string {
    return getMessage(getRequestLocale(event), key, params)
}

export function createLocalizedError(
    event: H3Event,
    statusCode: number,
    code: string,
    key: string,
    params: MessageParams = {},
) {
    return createError({
        statusCode,
        message: translateServer(event, key, params),
        data: {
            code,
            params,
        },
    })
}

function translateValidationIssue(event: H3Event, issue: { message?: string }, params: MessageParams = {}): string {
    const message = issue.message || ''
    if (!message) {
        return translateServer(event, 'validation.emailInvalid', params)
    }
    return message.includes('.') ? translateServer(event, message, params) : message
}

export function formatValidationError(event: H3Event, issues: Array<{ message?: string }>, params: MessageParams = {}): string {
    return issues.map((issue) => translateValidationIssue(event, issue, params)).join(', ')
}

export function createLocalizedValidationError(
    event: H3Event,
    issues: Array<{ message?: string }>,
    params: MessageParams = {},
) {
    const localizedIssues = issues.map((issue) => ({
        ...issue,
        message: translateValidationIssue(event, issue, params),
    }))
    return createError({
        statusCode: 400,
        message: formatValidationError(event, localizedIssues, params),
        data: {
            code: 'VALIDATION_ERROR',
            issues: localizedIssues,
        },
    })
}
