import { computed } from 'vue'

export function useRuntimeSiteUrl() {
    const runtimeConfig = useRuntimeConfig()
    const siteUrlState = useState<string>('afdian-site-url', () => {
        const configured = runtimeConfig.public?.siteUrl
            || runtimeConfig.baseUrl
            || process.env.NUXT_PUBLIC_SITE_URL
            || process.env.BASE_URL
            || process.env.NUXT_BASE_URL
            || 'http://localhost:3000'
        return String(configured).replace(/\/$/, '')
    })
    return siteUrlState.value
}

export function useLocaleSeoLinks() {
    const { locale } = useI18n()
    const route = useRoute()
    const siteUrl = useRuntimeSiteUrl()
    const currentPath = computed(() => {
        const full = route.fullPath || '/'
        const pathname = full.replace(/\?.*$/, '') || '/'
        return pathname.replace(/^\/en(?=\/|$)/, '') || '/'
    })
    const urlFor = (localeCode: 'zh-CN' | 'en', path: string) => {
        if (localeCode === 'en') {
            return `${siteUrl}${path === '/' ? '/en' : `/en${path}`}`
        }
        return `${siteUrl}${path === '/' ? '/' : path}`
    }
    const canonical = computed(() => urlFor(locale.value === 'en' ? 'en' : 'zh-CN', currentPath.value))
    const ogLocale = computed(() => locale.value === 'en' ? 'en_US' : 'zh_CN')
    const links = computed(() => [
        { rel: 'canonical' as const, href: canonical.value },
        { rel: 'alternate' as const, hreflang: 'zh-CN', href: urlFor('zh-CN', currentPath.value) },
        { rel: 'alternate' as const, hreflang: 'en-US', href: urlFor('en', currentPath.value) },
        { rel: 'alternate' as const, hreflang: 'x-default', href: urlFor('zh-CN', currentPath.value) },
    ])
    return { canonical, ogLocale, links }
}

export function usePageSeo(metaKey: string) {
    const { t } = useI18n()
    const { canonical, ogLocale, links } = useLocaleSeoLinks()
    const title = computed(() => t(`meta.${metaKey}`))
    const description = computed(() => t('meta.siteDescription'))
    useSeoMeta({
        title,
        description,
        ogTitle: title,
        ogDescription: description,
        ogLocale,
        ogUrl: canonical,
    })
    useHead({
        link: computed(() => links.value),
    })
}
