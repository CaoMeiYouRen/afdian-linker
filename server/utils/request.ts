import type { H3Event } from 'h3'
import { createLocalizedError } from './i18n'

function firstHeader(value: string | string[] | undefined): string | undefined {
    return Array.isArray(value) ? value[0] : value
}

/**
 * 拒绝明显来自其他站点的写请求，缓解登录 CSRF。
 *
 * 浏览器会发送 Origin / Sec-Fetch-Site；非浏览器客户端通常两者都没有，
 * 此时保持兼容，不额外拦截。
 */
export function assertSameOrigin(event: H3Event) {
    const headers = event.node?.req?.headers || {}

    const site = firstHeader(headers['sec-fetch-site'])
    if (site === 'same-origin' || site === 'none') {
        return
    }
    if (site) {
        throw createLocalizedError(event, 403, 'REQUEST_CROSS_SITE_REJECTED', 'errors.REQUEST_CROSS_SITE_REJECTED')
    }

    // 老浏览器可能没有 Sec-Fetch-Site，退化为 Origin 校验
    const origin = firstHeader(headers.origin)
    if (!origin) {
        return
    }

    const forwardedHost = firstHeader(headers['x-forwarded-host'])
    const host = forwardedHost?.split(',')[0]?.trim() || firstHeader(headers.host)
    if (!host) {
        return
    }

    const forwardedProto = firstHeader(headers['x-forwarded-proto'])
    const encrypted = (event.node?.req?.socket as { encrypted?: boolean } | undefined)?.encrypted
    const protocol = forwardedProto?.split(',')[0]?.trim() || (encrypted ? 'https' : 'http')

    if (origin !== `${protocol}://${host}`) {
        throw createLocalizedError(event, 403, 'REQUEST_CROSS_SITE_REJECTED', 'errors.REQUEST_CROSS_SITE_REJECTED')
    }
}
