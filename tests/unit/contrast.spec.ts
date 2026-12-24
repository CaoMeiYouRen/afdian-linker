// @vitest-environment node

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

function parseHex(hex: string): [number, number, number] {
    const normalized = hex.replace('#', '')
    const full = normalized.length === 3
        ? normalized.split('').map((char) => char + char).join('')
        : normalized
    return [0, 2, 4].map((offset) => Number.parseInt(full.slice(offset, offset + 2), 16)) as [number, number, number]
}

function luminance(hex: string): number {
    const [r, g, b] = parseHex(hex).map((value) => {
        const channel = value / 255
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(foreground: string, background: string): number {
    const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a) as [number, number]
    return (lighter + 0.05) / (darker + 0.05)
}

function readThemeCss() {
    return readFileSync(path.resolve(process.cwd(), 'assets/caomei-theme.css'), 'utf8')
}

describe('WCAG 对比度 token 门禁', () => {
    it('所有渠道品牌色与语义实心色对白字达到 AA 4.5:1', () => {
        const css = readThemeCss()
        const channels = [...css.matchAll(/--app-channel-([a-z-]+):\s*(#[0-9a-fA-F]{3,6})/g)]
        expect(new Set(channels.map((match) => match[1]))).toEqual(new Set(['alipay', 'wechat', 'stripe', 'paypal', 'applepay', 'afdian', 'patreon']))
        for (const match of channels) {
            const name = match[1] || ''
            const color = match[2] || ''
            expect(contrastRatio('#ffffff', color), `channel ${name} ${color}`).toBeGreaterThanOrEqual(4.5)
        }
        const solids = [...css.matchAll(/--caomei-color-(primary|success|warning|danger)-solid:\s*(#[0-9a-fA-F]{3,6})/g)]
        expect(solids.length).toBeGreaterThanOrEqual(8)
        for (const match of solids) {
            const name = match[1] || ''
            const color = match[2] || ''
            expect(contrastRatio('#ffffff', color), `solid ${name} ${color}`).toBeGreaterThanOrEqual(4.5)
        }
    })

    it('语言切换器当前项使用主色前景色且密码按钮保留 24px 点击目标', () => {
        const css = readThemeCss()
        expect(css).toContain('html:root .caomei-language-switcher__current')
        expect(css).toContain('color: var(--caomei-color-primary-foreground)')
        expect(css).toMatch(/\.caomei-password__toggle\.caomei-hit-target\s*\{[^}]*min-width:\s*24px;[^}]*min-height:\s*24px;/s)
    })
})
