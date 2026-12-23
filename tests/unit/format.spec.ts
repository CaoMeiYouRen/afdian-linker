// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { formatAppCurrency, formatAppDate, getDiscountPercent } from '@/utils/app-format'

describe('日期/货币/时区格式化', () => {
    it('按 locale 与时区格式化日期并保留中文连字符样式', () => {
        const value = '2026-01-01T00:00:00.000Z'
        expect(formatAppDate(value, 'zh-CN', 'Asia/Shanghai')).toBe('2026-01-01 08:00:00')
        expect(formatAppDate(value, 'en', 'Asia/Shanghai')).toBe('01/01/2026, 08:00:00')
        expect(formatAppDate('2025-12-31T16:30:00.000Z', 'zh-CN', 'Asia/Shanghai')).toBe('2026-01-01 00:30:00')
        expect(formatAppDate('2025-12-31T16:30:00.000Z', 'zh-CN', 'UTC')).toBe('2025-12-31 16:30:00')
    })

    it('默认使用 Asia/Shanghai 时区并处理空值与非法日期回退', () => {
        expect(formatAppDate('2026-01-01T00:00:00.000Z', 'zh-CN')).toBe('2026-01-01 08:00:00')
        expect(formatAppDate('2026-01-01T00:00:00.000Z', 'zh-CN', '')).toBe('2026-01-01 08:00:00')
        expect(formatAppDate(null, 'zh-CN')).toBe('')
        expect(formatAppDate(undefined, 'en')).toBe('')
        expect(formatAppDate('not-a-date', 'zh-CN')).toBe('')
        expect(formatAppDate(new Date('2026-01-01T00:00:00.000Z'), 'en', 'UTC')).toBe('01/01/2026, 00:00:00')
    })

    it('按 locale 与币种格式化货币并保留两位小数', () => {
        expect(formatAppCurrency(10, 'zh-CN', 'CNY')).toBe('¥10.00')
        expect(formatAppCurrency('10.5', 'en', 'CNY')).toBe('CN¥10.50')
        expect(formatAppCurrency(12.5, 'en', 'USD')).toBe('$12.50')
        expect(formatAppCurrency(12.5, 'zh-CN', 'USD')).toBe('US$12.50')
        expect(formatAppCurrency(10, 'zh-CN')).toBe('¥10.00')
        expect(formatAppCurrency(10, 'zh-CN', '')).toBe('¥10.00')
    })

    it('将折数换算为实际优惠百分比（英文折扣展示）', () => {
        expect(getDiscountPercent('8.3')).toBe(17)
        expect(getDiscountPercent(8.33)).toBe(17)
        expect(getDiscountPercent('10')).toBe(0)
        expect(getDiscountPercent('9.5')).toBe(5)
    })
})
