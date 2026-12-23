<template>
    <CaomeiButton
        class="theme-toggle"
        :class="`theme-toggle--${mode}`"
        :variant="variant"
        icon-only
        size="sm"
        :label="label"
        :title="label"
        :disabled="!canToggle"
        :data-theme-mode="mode"
        @click="cycleMode"
    >
        <template #icon>
            <component
                :is="icon"
                :size="18"
                aria-hidden="true"
            />
        </template>
    </CaomeiButton>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Monitor, Moon, Sun } from '@lucide/vue'
import type { ComponentVariant } from 'caomei-ui'
import { useAppTheme } from '@/composables/use-app-theme'

withDefaults(defineProps<{
    variant?: ComponentVariant
}>(), {
    variant: 'secondary',
})

const { mode, canToggle, cycleMode } = useAppTheme()
const { t } = useI18n()

const icons = {
    auto: Monitor,
    light: Sun,
    dark: Moon,
}
const icon = computed(() => icons[mode.value])
const label = computed(() => {
    const current = t('theme.currentLabel', { mode: t(`theme.${mode.value}`) })
    return canToggle.value ? `${current}${t('theme.toggleHint')}` : current
})
</script>

<style scoped>
.theme-toggle {
    flex-shrink: 0;
}
</style>
