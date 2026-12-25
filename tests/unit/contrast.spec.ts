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


describe('认证页主题背景与紧凑尺寸 token 门禁', () => {
    const css = readThemeCss()
    const loginVue = readFileSync(path.resolve(process.cwd(), 'pages/login.vue'), 'utf8')
    const cardVue = readFileSync(path.resolve(process.cwd(), 'components/auth-page-card.vue'), 'utf8')
    const blankLayout = readFileSync(path.resolve(process.cwd(), 'layouts/blank.vue'), 'utf8')

    it('登录页与 AuthPageCard 均使用主题背景 token，不再硬编码浅色蓝紫渐变', () => {
        for (const source of [loginVue, cardVue]) {
            expect(source).toContain('background: var(--app-auth-background)')
            expect(source).not.toMatch(/#1976D2/i)
            expect(source).not.toMatch(/#764ba2/i)
        }
        const usages = [...css.matchAll(/--app-auth-background:\s*(linear-gradient\([^;]+);/g)]
        expect(usages).toHaveLength(3)
    })

    it('暗色与 auto 暗色认证背景使用低亮度深色渐变并切换卡片表面/阴影', () => {
        const darkGradients = [...css.matchAll(/--app-auth-background:\s*linear-gradient\(([^;]+)\);/g)]
            .map((match) => match[1] || '')
            .filter((gradient) => /#0b1220/i.test(gradient))
        expect(darkGradients).toHaveLength(2)
        for (const gradient of darkGradients) {
            const hexes = [...gradient.matchAll(/#([0-9a-fA-F]{6})/g)].map((match) => `#${match[1]}`)
            expect(hexes.length).toBeGreaterThanOrEqual(3)
            for (const hex of hexes) {
                expect(luminance(hex), `dark auth bg ${hex}`).toBeLessThan(0.05)
            }
        }
        expect(css).toMatch(/html\.dark,\s*html\[data-theme="dark"\]\s*\{[\s\S]*?--app-auth-background:/)
        expect(css).toMatch(/@media \(prefers-color-scheme: dark\)\s*\{\s*html:root\[data-scheme="auto"\][\s\S]*?--app-auth-background:/)
        expect(css.match(/--app-auth-card-bg:\s*color-mix\(in srgb, var\(--caomei-color-bg-elevated\) 94%, transparent\)/g)?.length).toBeGreaterThanOrEqual(2)
        const controlFgUsages = [...css.matchAll(/--app-auth-control-fg:\s*([^;]+);/g)].map((match) => match[1]?.trim() || '')
        expect(controlFgUsages).toHaveLength(3)
        expect(controlFgUsages[0]).toBe('#fff')
        expect(blankLayout).toContain('.blank-controls :deep(.caomei-language-switcher__current)')
        expect(blankLayout).toContain('color: var(--app-auth-control-fg)')
        // #f5f5f5 对应 caomei-ui 暗色 --caomei-color-text 默认值
        expect(contrastRatio('#f5f5f5', '#24143f'), 'dark auth control fg vs lightest dark bg').toBeGreaterThanOrEqual(7)
    })

    it('桌面认证卡片保持紧凑宽度且移动端保留全宽与 48px 控件', () => {
        const widthMatch = css.match(/--app-auth-card-max-width:\s*(\d+)px;/)
        expect(widthMatch).not.toBeNull()
        const width = Number(widthMatch?.[1])
        expect(width).toBeGreaterThanOrEqual(420)
        expect(width).toBeLessThanOrEqual(480)
        expect(css).toMatch(/@media \(width <= 600px\)[\s\S]*?--app-auth-card-max-width:\s*100vw;/)
        expect(css).toMatch(/@media \(width <= 600px\)[\s\S]*?--app-auth-control-height:\s*48px;/)
        expect(css).toMatch(/@media \(width <= 600px\)[\s\S]*?--app-auth-button-height:\s*44px;/)
        // 移动 auto 暗色需同时覆盖卡片表面与去除桌面阴影（避免继承桌面描边/大阴影）
        expect(css).toMatch(/@media \(width <= 600px\) and \(prefers-color-scheme: dark\)\s*\{\s*html:root\[data-scheme="auto"\]:not\(\.light, \[data-theme="light"\]\)\s*\{[^}]*--app-auth-card-bg:[^;]+;[^}]*--app-auth-card-shadow:\s*none;/s)
    })
})
