<template>
    <div>
        <CaomeiConfigProvider :locale="caomeiLocale">
            <CaomeiTooltipProvider>
                <CaomeiToastProvider>
                    <NuxtLayout>
                        <NuxtPage />
                    </NuxtLayout>
                </CaomeiToastProvider>
            </CaomeiTooltipProvider>
        </CaomeiConfigProvider>
    </div>
</template>

<script setup lang="ts">
import { useAppTheme } from '@/composables/use-app-theme'
import { useAppLocale } from '@/composables/use-app-locale'

useAppTheme()
const { caomeiLocale } = useAppLocale()
const i18nHead = useLocaleHead({ dir: true, lang: true, seo: true })
useHead(() => ({
    htmlAttrs: {
        lang: i18nHead.value.htmlAttrs?.lang,
        dir: i18nHead.value.htmlAttrs?.dir,
    },
    link: i18nHead.value.link,
    meta: i18nHead.value.meta,
}))
</script>
