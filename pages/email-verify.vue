<template>
    <div class="verify-page">
        <CaomeiResult
            :status="status === 'success' ? 'success' : 'danger'"
            :title="status === 'success' ? '邮箱验证成功' : '邮箱验证失败'"
            :description="status === 'success' ? '正在跳转到个人资料页...' : (message || '验证链接已失效或无效，正在跳转到个人资料页...')"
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
const status = route.query.status === 'success' ? 'success' : 'fail'
const message = route.query.message as string || ''

onMounted(() => {
    useTimeoutFn(() => {
        navigateTo('/profile')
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
