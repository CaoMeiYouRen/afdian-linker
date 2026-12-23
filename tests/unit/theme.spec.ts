// @vitest-environment node

import { describe, expect, it } from 'vitest'
import {
    THEME_COOKIE_MAX_AGE,
    THEME_COOKIE_NAME,
    applyThemeToRoot,
    nextThemeMode,
    normalizeThemeMode,
    resolveEffectiveThemeMode,
    resolveThemePreference,
    resolveThemeRootAttributes,
} from '@/composables/use-app-theme'

describe('app theme utilities', () => {
    it('normalizes supported theme modes and falls back safely', () => {
        expect(normalizeThemeMode('light')).toBe('light')
        expect(normalizeThemeMode(' DARK ')).toBe('dark')
        expect(normalizeThemeMode('auto')).toBe('auto')
        expect(normalizeThemeMode('sepia')).toBe('auto')
        expect(normalizeThemeMode(undefined, 'light')).toBe('light')
        expect(THEME_COOKIE_NAME).toBe('afdian_theme')
        expect(THEME_COOKIE_MAX_AGE).toBe(60 * 60 * 24 * 365)
    })

    it('honors forced mode before cookie preference', () => {
        expect(resolveThemePreference('auto', 'dark')).toBe('dark')
        expect(resolveThemePreference('auto', 'invalid')).toBe('auto')
        expect(resolveThemePreference('light', 'dark')).toBe('light')
        expect(resolveEffectiveThemeMode('auto', 'dark')).toBe('dark')
        expect(resolveEffectiveThemeMode('light', 'dark')).toBe('light')
    })

    it('resolves SSR root attributes for all theme states', () => {
        expect(resolveThemeRootAttributes('auto')).toEqual({ 'data-scheme': 'auto' })
        expect(resolveThemeRootAttributes('light')).toEqual({ class: 'light' })
        expect(resolveThemeRootAttributes('dark')).toEqual({ class: 'dark' })
        expect(resolveThemeRootAttributes('light', 'light')).toEqual({
            class: 'light',
            'data-theme-forced': 'light',
        })
        expect(resolveThemeRootAttributes('auto', 'light')).toEqual({
            'data-scheme': 'auto',
            'data-theme-forced': 'light',
        })
    })

    it('cycles auto -> light -> dark -> auto', () => {
        expect(nextThemeMode('auto')).toBe('light')
        expect(nextThemeMode('light')).toBe('dark')
        expect(nextThemeMode('dark')).toBe('auto')
    })

    it('applies and removes root classes and data-scheme', () => {
        const classes = new Set<string>()
        const attrs = new Map<string, string>()
        const root = {
            classList: {
                toggle(name: string, force?: boolean) {
                    if (force) {
                        classes.add(name)
                    } else {
                        classes.delete(name)
                    }
                },
            },
            setAttribute(name: string, value: string) {
                attrs.set(name, value)
            },
            removeAttribute(name: string) {
                attrs.delete(name)
            },
        } as unknown as HTMLElement

        applyThemeToRoot(root, 'dark')
        expect([...classes]).toEqual(['dark'])
        expect(attrs.has('data-scheme')).toBe(false)

        applyThemeToRoot(root, 'auto')
        expect([...classes]).toEqual([])
        expect(attrs.get('data-scheme')).toBe('auto')

        applyThemeToRoot(root, 'light')
        expect([...classes]).toEqual(['light'])
        expect(attrs.has('data-scheme')).toBe(false)
    })
})
