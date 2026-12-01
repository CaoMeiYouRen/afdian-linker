// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { isValidWebhookToken } from '@/server/utils/webhook'

describe('isValidWebhookToken', () => {
    it('rejects missing or empty tokens', () => {
        expect(isValidWebhookToken(undefined, 'x')).toBe(false)
        expect(isValidWebhookToken('', '')).toBe(false)
        expect(isValidWebhookToken('secret', '')).toBe(false)
        expect(isValidWebhookToken('secret', undefined)).toBe(false)
        expect(isValidWebhookToken('secret', ['secret'])).toBe(false)
    })

    it('accepts an exact match', () => {
        expect(isValidWebhookToken('secret', 'secret')).toBe(true)
    })

    it('rejects different tokens', () => {
        expect(isValidWebhookToken('secret', 'Secret')).toBe(false)
        expect(isValidWebhookToken('secret', 'secret ')).toBe(false)
    })
})
