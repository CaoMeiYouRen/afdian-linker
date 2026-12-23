import { computed, readonly, watch } from 'vue'
import { useTheme } from 'caomei-ui'

export type ThemeMode = 'light' | 'dark' | 'auto'

export const THEME_COOKIE_NAME = 'afdian_theme'
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365
const THEME_MODES: ThemeMode[] = ['auto', 'light', 'dark']

export type ThemeRootAttributes = Record<string, string | undefined>

export function normalizeThemeMode(value: unknown, fallback: ThemeMode = 'auto'): ThemeMode {
    if (typeof value !== 'string') {
        return fallback
    }
    const normalized = value.trim().toLowerCase()
    if (normalized === 'light' || normalized === 'dark' || normalized === 'auto') {
        return normalized
    }
    return fallback
}

export function resolveThemePreference(forced: ThemeMode, cookieValue: unknown): ThemeMode {
    if (forced !== 'auto') {
        return forced
    }
    return normalizeThemeMode(cookieValue, 'auto')
}

export function resolveEffectiveThemeMode(forced: ThemeMode, preference: ThemeMode): ThemeMode {
    return forced !== 'auto' ? forced : normalizeThemeMode(preference, 'auto')
}

export function resolveThemeRootAttributes(mode: ThemeMode, forced: ThemeMode = 'auto'): ThemeRootAttributes {
    const effective = normalizeThemeMode(mode, 'auto')
    const normalizedForced = normalizeThemeMode(forced, 'auto')
    const attrs: ThemeRootAttributes = {}
    if (normalizedForced !== 'auto') {
        attrs['data-theme-forced'] = normalizedForced
    }
    if (effective === 'auto') {
        attrs['data-scheme'] = 'auto'
    } else {
        attrs.class = effective
    }
    return attrs
}

export function nextThemeMode(current: ThemeMode): ThemeMode {
    const index = THEME_MODES.indexOf(normalizeThemeMode(current, 'auto'))
    return THEME_MODES[(index + 1) % THEME_MODES.length] ?? 'auto'
}

export function applyThemeToRoot(root: HTMLElement, mode: ThemeMode): void {
    const effective = normalizeThemeMode(mode, 'auto')
    root.classList.toggle('dark', effective === 'dark')
    root.classList.toggle('light', effective === 'light')
    if (effective === 'auto') {
        root.setAttribute('data-scheme', 'auto')
    } else {
        root.removeAttribute('data-scheme')
    }
}

type ThemeController = ReturnType<typeof useTheme>

function getThemeController(initialMode: ThemeMode): ThemeController | undefined {
    if (!import.meta.client) {
        return undefined
    }
    const nuxtApp = useNuxtApp() as ReturnType<typeof useNuxtApp> & { _afdianThemeController?: ThemeController }
    if (!nuxtApp._afdianThemeController) {
        // 复用 caomei-ui 的 useTheme（DOM class / data-scheme 与系统偏好监听），
        // 但把模式存放在 Nuxt useState 全局单例中，避免多次调用 useTheme 产生独立 mode。
        nuxtApp._afdianThemeController = useTheme(initialMode)
    }
    return nuxtApp._afdianThemeController
}

export function useAppTheme() {
    const runtimeConfig = useRuntimeConfig()
    const forcedMode = computed<ThemeMode>(() => normalizeThemeMode(runtimeConfig.public?.themeMode, 'auto'))
    const cookie = useCookie<ThemeMode | null>(THEME_COOKIE_NAME, {
        default: () => null,
        sameSite: 'lax',
        path: '/',
        maxAge: THEME_COOKIE_MAX_AGE,
    })
    const preference = useState<ThemeMode>('afdian-theme-preference', () => resolveThemePreference(forcedMode.value, cookie.value))
    const effectiveMode = computed<ThemeMode>(() => resolveEffectiveThemeMode(forcedMode.value, preference.value))
    const controller = getThemeController(effectiveMode.value)
    const isDark = computed(() => controller ? controller.isDark.value : effectiveMode.value === 'dark')
    const canToggle = computed(() => forcedMode.value === 'auto')

    const rootAttrs = computed(() => resolveThemeRootAttributes(effectiveMode.value, forcedMode.value))
    useHead({
        htmlAttrs: {
            class: computed(() => rootAttrs.value.class),
            'data-scheme': computed(() => rootAttrs.value['data-scheme']),
            'data-theme-forced': computed(() => rootAttrs.value['data-theme-forced']),
        },
    })

    const syncDom = (mode: ThemeMode) => {
        if (!import.meta.client) {
            return
        }
        applyThemeToRoot(document.documentElement, mode)
        controller?.setMode(mode)
    }

    if (import.meta.client) {
        syncDom(effectiveMode.value)
        watch(effectiveMode, (mode) => syncDom(mode))
    }

    const setMode = (next: ThemeMode) => {
        if (!canToggle.value) {
            return
        }
        const normalized = normalizeThemeMode(next, 'auto')
        preference.value = normalized
        cookie.value = normalized
        if (import.meta.client) {
            syncDom(normalized)
        }
    }

    const cycleMode = () => {
        setMode(nextThemeMode(effectiveMode.value))
    }

    return {
        mode: readonly(effectiveMode),
        preference: readonly(preference),
        forcedMode: readonly(forcedMode),
        isDark,
        canToggle,
        setMode,
        cycleMode,
    }
}
