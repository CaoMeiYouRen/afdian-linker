import { computed } from 'vue'

export function usePageSeo(metaKey: string) {
    const { t, locale } = useI18n()
    const runtimeConfig = useRuntimeConfig()
    const route = useRoute()
    const siteUrl = computed(() => String(runtimeConfig.public?.siteUrl || '').replace(/\/$/, ''))
    const ogLocale = computed(() => locale.value === 'en' ? 'en_US' : 'zh_CN')
    const title = computed(() => t(`meta.${metaKey}`))
    const description = computed(() => t('meta.siteDescription'))
    const path = computed(() => {
        const full = route.fullPath || '/'
        return full.replace(/\?.*$/, '')
    })
    const canonical = computed(() => siteUrl.value ? `${siteUrl.value}${path.value === '/' ? '' : path.value}` : '')
    useSeoMeta({
        title,
        description,
        ogTitle: title,
        ogDescription: description,
        ogLocale,
        ogUrl: canonical,
    })
    useHead({
        link: computed(() => canonical.value ? [{ rel: 'canonical', href: canonical.value }] : []),
    })
}
