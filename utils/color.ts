import type { PaymentChannelType } from '~/types/channel'

const channelColorVariables: Record<PaymentChannelType, string> = {
    alipay: '--app-channel-alipay',
    wechat: '--app-channel-wechat',
    stripe: '--app-channel-stripe',
    paypal: '--app-channel-paypal',
    applepay: '--app-channel-applepay',
    afdian: '--app-channel-afdian',
    patreon: '--app-channel-patreon',
}

export const getChannelColor = (channel: PaymentChannelType) => {
    const cssVariable = channelColorVariables[channel]
    return cssVariable ? `var(${cssVariable})` : 'var(--caomei-color-neutral-solid)'
}
