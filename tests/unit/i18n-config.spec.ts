// @vitest-environment node

import { describe, expect, it } from 'vitest'
import zhCNRaw from '../../i18n/locales/zh-CN.json?raw'
import enUSRaw from '../../i18n/locales/en-US.json?raw'
import { zhCNMessages, enUSMessages } from '@/server/utils/i18n-messages'

const zhCN = JSON.parse(zhCNRaw)
const enUS = JSON.parse(enUSRaw)
import { createLocalizedError, formatValidationError, getMessage, getRequestLocale, getWebRequestLocale, normalizeAppLocale, translateServer } from '@/server/utils/i18n'
import { normalizeAppLocale as normalizeClientLocale, toCaomeiLocale, toI18nLocale } from '@/utils/i18n-locale'
import { isLocalizedAdminPath, localizePath, stripLocalePrefix } from '@/utils/i18n-path'
import { isAdminRequestPath } from '@/server/utils/path'

function collectKeys(value: unknown, prefix = ''): string[] {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return [prefix]
    }
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => collectKeys(child, prefix ? `${prefix}.${key}` : key))
}

function fakeEvent(headers: Record<string, string> = {}, query: Record<string, string> = {}) {
    return {
        node: { req: { headers } },
        headers: new Headers(headers),
        path: '/api/test',
        context: {},
        _query: query,
    } as never
}

describe('i18n utilities', () => {
    it('keeps zh-CN and en-US message keys in sync and server copy aligned', () => {
        expect(collectKeys(zhCN).sort()).toEqual(collectKeys(enUS).sort())
        expect(collectKeys(zhCNMessages).sort()).toEqual(collectKeys(zhCN).sort())
        expect(collectKeys(enUSMessages).sort()).toEqual(collectKeys(enUS).sort())
    })

    it('normalizes locales and maps app locale to caomei locale', () => {
        expect(normalizeAppLocale('en-US')).toBe('en')
        expect(normalizeAppLocale('zh')).toBe('zh-CN')
        expect(normalizeAppLocale('fr')).toBe('zh-CN')
        expect(normalizeClientLocale('en')).toBe('en')
        expect(toCaomeiLocale('en')).toBe('en-US')
        expect(toCaomeiLocale('zh-CN')).toBe('zh-CN')
        expect(toI18nLocale('en-US')).toBe('en')
    })

    it('strips and localizes locale-prefixed paths safely', () => {
        expect(stripLocalePrefix('/en/login')).toEqual({ locale: 'en', path: '/login' })
        expect(stripLocalePrefix('/en')).toEqual({ locale: 'en', path: '/' })
        expect(stripLocalePrefix('/login')).toEqual({ locale: 'zh-CN', path: '/login' })
        expect(localizePath('en', '/login')).toBe('/en/login')
        expect(localizePath('en', '/')).toBe('/en')
        expect(localizePath('zh-CN', '/orders')).toBe('/orders')
        expect(isLocalizedAdminPath('/en/admin/orders')).toBe(true)
        expect(isLocalizedAdminPath('/admin/users')).toBe(true)
        expect(isLocalizedAdminPath('/english/admin')).toBe(false)
        expect(isAdminRequestPath('/en/admin/orders')).toBe(true)
        expect(isAdminRequestPath('/admin/users')).toBe(true)
        expect(isAdminRequestPath('/api/admin/orders')).toBe(true)
    })

    it('translates nested messages with interpolation and safe fallback', () => {
        expect(getMessage('zh-CN', 'errors.AUTH_INVALID_CREDENTIALS')).toBe('用户名或密码错误')
        expect(getMessage('en', 'validation.passwordTooShort', { count: 8 })).toBe('Password must be at least 8 characters')
        expect(getMessage('en', 'errors.MISSING_KEY')).toBe('errors.MISSING_KEY')
    })

    it('detects request locale from query, cookie and accept-language', () => {
        expect(getRequestLocale(fakeEvent({ 'accept-language': 'en-US,en;q=0.9' }))).toBe('en')
        expect(getRequestLocale(fakeEvent({ cookie: 'afdian_locale=en' }))).toBe('en')
        expect(getRequestLocale(fakeEvent({ 'accept-language': 'zh-CN,zh;q=0.9' }))).toBe('zh-CN')
        expect(translateServer(fakeEvent({ cookie: 'afdian_locale=en' }), 'errors.AUTH_LOGIN_SUCCESS')).toBe('Signed in successfully')
    })

    it('creates localized errors with stable data.code and formats validation keys', () => {
        const error = createLocalizedError(fakeEvent({ 'accept-language': 'en' }), 401, 'AUTH_INVALID_CREDENTIALS', 'errors.AUTH_INVALID_CREDENTIALS') as { statusCode: number, message: string, data: { code: string } }
        expect(error.statusCode).toBe(401)
        expect(error.message).toBe('Invalid username or password')
        expect(error.data.code).toBe('AUTH_INVALID_CREDENTIALS')
        expect(formatValidationError(fakeEvent({ 'accept-language': 'en' }), [{ message: 'validation.usernameRequired' }])).toBe('Username is required')
        expect(formatValidationError(fakeEvent({ 'accept-language': 'en' }), [{ message: 'validation.passwordTooShort' }], { count: 8 })).toBe('Password must be at least 8 characters')
        expect(formatValidationError(fakeEvent({}), [{ message: 'validation.passwordTooShort' }], { count: 8 })).toBe('密码长度至少为8位')
    })
    it('detects request locale from web Request query, cookie and accept-language', () => {
        expect(getWebRequestLocale(undefined)).toBe('zh-CN')
        expect(getWebRequestLocale(new Request('http://localhost/api/test?lang=en'))).toBe('en')
        expect(getWebRequestLocale(new Request('http://localhost/api/test?locale=en-US'))).toBe('en')
        expect(getWebRequestLocale(new Request('http://localhost/api/test', {
            headers: { cookie: 'afdian_locale=en' },
        }))).toBe('en')
        expect(getWebRequestLocale(new Request('http://localhost/api/test', {
            headers: { 'accept-language': 'en-US,en;q=0.9' },
        }))).toBe('en')
        expect(getWebRequestLocale(new Request('http://localhost/api/test', {
            headers: { cookie: 'afdian_locale=zh-CN', 'accept-language': 'en-US' },
        }))).toBe('zh-CN')
        expect(getWebRequestLocale(new Request('http://localhost/api/test?lang=en', {
            headers: { cookie: 'afdian_locale=zh-CN' },
        }))).toBe('en')
    })

})
