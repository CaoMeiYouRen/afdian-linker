import type { ComponentTone } from 'caomei-ui'

/**
 * 将历史 Vuetify / 语义颜色名映射到 caomei-ui 的 ComponentTone。
 * 仅用于展示层色调转换，不改变订单状态/渠道枚举。
 */
export function toCaomeiTone(color?: string | null): ComponentTone {
    switch (color) {
        case 'primary':
        case 'info':
        case 'blue':
            return 'primary'
        case 'success':
        case 'green':
            return 'success'
        case 'warning':
        case 'orange':
        case 'amber':
            return 'warning'
        case 'error':
        case 'danger':
        case 'red':
            return 'danger'
        default:
            return 'neutral'
    }
}
