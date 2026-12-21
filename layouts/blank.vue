<template>
    <div v-if="userStore.isReady" class="blank-layout">
        <slot />
    </div>
    <div v-else class="blank-loading">
        <CaomeiProgressSpinner
            size="lg"
            :stroke-width="7"
            class="blank-loading__spinner"
        />
    </div>
</template>

<script setup lang="ts">
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()

// 确保登录状态已校验，避免布局抖动
await userStore.fetchUserInfo()

</script>

<style lang="scss" scoped>
.blank-layout {
    display: block;
    flex: 1 0 auto;
    min-width: 100vw;
    width: 100%;
    box-sizing: border-box;
}

.blank-loading {
    min-height: 100vh;
    min-width: 100vw;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
}

.blank-loading__spinner {
    --caomei-progress-spinner-size: 128px;
}
</style>
