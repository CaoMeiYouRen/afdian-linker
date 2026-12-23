import { computed } from 'vue'
import { normalizeAppLocale, toCaomeiLocale, type AppLocale, type CaomeiAppLocale } from '@/utils/i18n-locale'


export function useAppLocale() {
    const runtimeConfig = useRuntimeConfig()
    const { locale } = useI18n()
    const i18nEnabled = computed(() => runtimeConfig.public?.i18nEnabled !== false)
    const appLocale = computed<AppLocale>(() => i18nEnabled.value ? normalizeAppLocale(locale.value) : 'zh-CN')
    const caomeiLocale = computed<CaomeiAppLocale>(() => toCaomeiLocale(appLocale.value))
    return {
        appLocale,
        caomeiLocale,
        i18nEnabled,
    }
}
