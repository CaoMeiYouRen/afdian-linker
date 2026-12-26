// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
    setResponseHeaders: vi.fn(),
}))

vi.mock('h3', () => ({
    defineEventHandler: <T>(handler: T) => handler,
    setResponseHeaders: mocks.setResponseHeaders,
}))

const { default: securityHeadersMiddleware } = await import('@/server/middleware/0-security-headers')

describe('security headers middleware', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('为所有响应设置基础安全头且不引入严格 CSP', () => {
        const event = {} as any
        securityHeadersMiddleware(event)
        expect(mocks.setResponseHeaders).toHaveBeenCalledTimes(1)
        const [calledEvent, headers] = mocks.setResponseHeaders.mock.calls[0] || []
        expect(calledEvent).toBe(event)
        expect(headers).toEqual({
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
        })
        expect(headers).not.toHaveProperty('Content-Security-Policy')
    })
})
