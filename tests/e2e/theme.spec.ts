// @vitest-environment happy-dom

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { getThemeBootstrapScript } from '@/utils/theme-bootstrap'

function clearThemeCookie() {
    document.cookie = 'afdian_theme=; Max-Age=0; path=/'
}

function setThemeCookie(value: string) {
    document.cookie = `afdian_theme=${value}; path=/`
}

function resetRoot() {
    document.documentElement.className = ''
    document.documentElement.removeAttribute('data-scheme')
    document.documentElement.removeAttribute('data-theme-forced')
}

function runBootstrapScript() {
    new Function(getThemeBootstrapScript())()
}

describe('主题首屏引导与 token E2E', () => {
    beforeEach(() => {
        clearThemeCookie()
        resetRoot()
    })

    it('cookie 决定首屏 light/dark/auto，非法值回退 auto', () => {
        setThemeCookie('dark')
        runBootstrapScript()
        expect(document.documentElement.classList.contains('dark')).toBe(true)
        expect(document.documentElement.classList.contains('light')).toBe(false)
        expect(document.documentElement.getAttribute('data-scheme')).toBeNull()

        resetRoot()
        setThemeCookie('light')
        runBootstrapScript()
        expect(document.documentElement.classList.contains('light')).toBe(true)
        expect(document.documentElement.getAttribute('data-scheme')).toBeNull()

        resetRoot()
        setThemeCookie('auto')
        runBootstrapScript()
        expect(document.documentElement.classList.contains('light')).toBe(false)
        expect(document.documentElement.classList.contains('dark')).toBe(false)
        expect(document.documentElement.getAttribute('data-scheme')).toBe('auto')

        resetRoot()
        setThemeCookie('sepia')
        runBootstrapScript()
        expect(document.documentElement.getAttribute('data-scheme')).toBe('auto')

        resetRoot()
        clearThemeCookie()
        runBootstrapScript()
        expect(document.documentElement.getAttribute('data-scheme')).toBe('auto')
    })

    it('强制主题优先于 cookie，且重复执行会清理旧 class', () => {
        setThemeCookie('dark')
        document.documentElement.setAttribute('data-theme-forced', 'light')
        runBootstrapScript()
        expect(document.documentElement.classList.contains('light')).toBe(true)
        expect(document.documentElement.classList.contains('dark')).toBe(false)

        resetRoot()
        setThemeCookie('light')
        runBootstrapScript()
        document.documentElement.setAttribute('data-theme-forced', 'dark')
        runBootstrapScript()
        expect(document.documentElement.classList.contains('dark')).toBe(true)
        expect(document.documentElement.classList.contains('light')).toBe(false)
        expect(document.documentElement.getAttribute('data-scheme')).toBeNull()

        resetRoot()
        document.documentElement.setAttribute('data-scheme', 'auto')
        setThemeCookie('dark')
        document.documentElement.setAttribute('data-theme-forced', 'dark')
        runBootstrapScript()
        expect(document.documentElement.classList.contains('dark')).toBe(true)
        expect(document.documentElement.getAttribute('data-scheme')).toBeNull()
    })

    it('主题 stylesheet 保留浅色/暗色/auto 语义 token 作用域', () => {
        const css = readFileSync(path.resolve(process.cwd(), 'assets/caomei-theme.css'), 'utf8')
        expect(css).toContain('html:root:not(.dark, [data-theme="dark"])')
        expect(css).toContain('html[data-theme="dark"]')
        expect(css).toContain('html:root[data-scheme="auto"]')
        const base = readFileSync(path.resolve(process.cwd(), 'assets/base.css'), 'utf8')
        expect(base).toContain('html[data-scheme="auto"]')
    })
})
