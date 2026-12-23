// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { getChannelColor } from '@/utils/color'

describe('channel colors', () => {
    it('maps every supported payment channel to a theme CSS variable', () => {
        expect(getChannelColor('alipay')).toBe('var(--app-channel-alipay)')
        expect(getChannelColor('wechat')).toBe('var(--app-channel-wechat)')
        expect(getChannelColor('stripe')).toBe('var(--app-channel-stripe)')
        expect(getChannelColor('paypal')).toBe('var(--app-channel-paypal)')
        expect(getChannelColor('applepay')).toBe('var(--app-channel-applepay)')
        expect(getChannelColor('afdian')).toBe('var(--app-channel-afdian)')
        expect(getChannelColor('patreon')).toBe('var(--app-channel-patreon)')
    })

    it('falls back to neutral token for unknown channels', () => {
        expect(getChannelColor('unknown' as never)).toBe('var(--caomei-color-neutral-solid)')
    })
})
