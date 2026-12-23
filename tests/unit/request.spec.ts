// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assertSameOrigin } from '@/server/utils/request'

function makeEvent(headers: Record<string, string | string[] | undefined>) {
    return {
        node: {
            req: {
                headers,
                socket: {},
            },
        },
    } as any
}

describe('assertSameOrigin', () => {
    beforeEach(() => {
        vi.stubGlobal('createError', (input: { statusCode?: number, message?: string }) => Object.assign(new Error(input.message), input))
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('rejects cross-site requests', () => {
        expect(() => assertSameOrigin(makeEvent({ 'sec-fetch-site': 'cross-site' }))).toThrow('跨站请求已被拒绝')
        expect(() => assertSameOrigin(makeEvent({ 'sec-fetch-site': 'same-site' }))).toThrow('跨站请求已被拒绝')
    })

    it('allows same-origin and user-initiated requests', () => {
        expect(() => assertSameOrigin(makeEvent({ 'sec-fetch-site': 'same-origin' }))).not.toThrow()
        expect(() => assertSameOrigin(makeEvent({ 'sec-fetch-site': 'none' }))).not.toThrow()
    })

    it('allows non-browser clients without Origin / Sec-Fetch-Site', () => {
        expect(() => assertSameOrigin(makeEvent({}))).not.toThrow()
    })

    it('falls back to Origin matching when Sec-Fetch-Site is absent', () => {
        expect(() => assertSameOrigin(makeEvent({
            origin: 'https://example.com',
            host: 'example.com',
            'x-forwarded-proto': 'https',
        }))).not.toThrow()

        expect(() => assertSameOrigin(makeEvent({
            origin: 'https://evil.example',
            host: 'example.com',
            'x-forwarded-proto': 'https',
        }))).toThrow('跨站请求已被拒绝')
    })
    it('localizes cross-site rejection with stable code', () => {
        try {
            assertSameOrigin({
                node: { req: { headers: { 'sec-fetch-site': 'cross-site', 'accept-language': 'en' }, socket: {} } },
            } as any)
            expect.unreachable('should throw')
        } catch (error: any) {
            expect(error.statusCode).toBe(403)
            expect(error.message).toBe('Cross-site request rejected')
            expect(error.data).toMatchObject({ code: 'REQUEST_CROSS_SITE_REJECTED' })
        }
        try {
            assertSameOrigin(makeEvent({ 'sec-fetch-site': 'cross-site' }))
            expect.unreachable('should throw')
        } catch (error: any) {
            expect(error.statusCode).toBe(403)
            expect(error.message).toBe('跨站请求已被拒绝')
            expect(error.data).toMatchObject({ code: 'REQUEST_CROSS_SITE_REJECTED' })
        }
    })

})
