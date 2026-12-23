<template>
    <div class="error-page">
        <CaomeiResult
            :status="isNotFound ? '404' : '500'"
            :title="isNotFound ? t('meta.errorNotFound') : t('meta.errorGeneric')"
            :description="errorMessage"
            size="lg"
        >
            <template #extra>
                <CaomeiButton
                    variant="primary"
                    @click="goHome"
                >
                    {{ t('nav.home') }}
                </CaomeiButton>
            </template>
        </CaomeiResult>
    </div>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const { t } = useI18n()
const localePath = useLocalePath()
const isNotFound = computed(() => props.error.statusCode === 404)
const errorMessage = computed(() => {
    if (isNotFound.value) {
        return t('errors.PAGE_NOT_FOUND')
    }
    return t('meta.errorGenericDescription')
})

function goHome() {
    clearError({ redirect: localePath('/') })
}
</script>

<style scoped>
.error-page {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    box-sizing: border-box;
    background: var(--caomei-color-bg);
    color: var(--caomei-color-text);
}
</style>
