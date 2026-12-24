<template>
    <div class="verify-page">
        <CaomeiResult
            :status="status === 'success' ? 'success' : 'danger'"
            :title="status === 'success' ? t('auth.emailVerify.successTitle') : t('auth.emailVerify.failTitle')"
            :description="status === 'success' ? t('auth.emailVerify.successDescription') : (message || t('auth.emailVerify.failDescription'))"
            size="lg"
        />
    </div>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { onMounted } from 'vue'
import { useTimeoutFn } from '@vueuse/core'

definePageMeta({
    layout: 'blank',
})

const route = useRoute()
const { t } = useI18n()
usePageSeo('emailVerify')
const localePath = useLocalePath()
const status = route.query.status === 'success' ? 'success' : 'fail'
const message = route.query.message as string || ''

onMounted(() => {
    useTimeoutFn(() => {
        navigateTo(localePath('/profile'))
    }, 2000)
})
</script>

<style lang="scss" scoped>
.verify-page {
    min-height: 60vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    box-sizing: border-box;
}
</style>
