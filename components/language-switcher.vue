<template>
    <CaomeiLanguageSwitcher
        v-if="i18nEnabled"
        class="language-switcher"
        :locales="['zh-CN', 'en-US']"
        :model-value="caomeiLocale"
        :label="label"
        :disabled="switching"
        @update:model-value="handleLocaleChange"
        @change="handleLocaleChange"
    />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CaomeiLocale } from 'caomei-ui'
import { toCaomeiLocale, toI18nLocale } from '@/utils/i18n-locale'
import { useAppLocale } from '@/composables/use-app-locale'

const { t } = useI18n()
const { caomeiLocale, i18nEnabled } = useAppLocale()
const switchLocalePath = useSwitchLocalePath()
const localeCookie = useCookie<string | null>('afdian_locale', {
    default: () => null,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
})
const switching = ref(false)
const label = computed(() => t('common.language'))

async function handleLocaleChange(value: CaomeiLocale) {
    if (switching.value) {
        return
    }
    const nextLocale = toI18nLocale(value)
    if (toCaomeiLocale(nextLocale) === caomeiLocale.value) {
        return
    }
    switching.value = true
    try {
        const targetPath = switchLocalePath(nextLocale)
        localeCookie.value = nextLocale
        if (targetPath && targetPath !== useRoute().fullPath) {
            await navigateTo(targetPath)
        }
    } finally {
        switching.value = false
    }
}
</script>

<style scoped>
.language-switcher {
    flex-shrink: 0;
}

.language-switcher :deep(.caomei-language-switcher__current) {
    color: var(--caomei-color-primary-foreground);
}
</style>
