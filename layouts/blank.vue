<template>
    <div v-if="userStore.isReady" class="blank-layout">
        <div class="blank-controls">
            <LanguageSwitcher />
            <ThemeToggle class="blank-theme-toggle" />
        </div>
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

.blank-controls {
    position: fixed;
    top: 16px;
    right: 16px;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 8px;
}

.blank-theme-toggle {
    position: static;
}

.blank-controls :deep(.caomei-language-switcher__current) {
    color: var(--app-auth-control-fg);
}

@media (width <= 600px) {
    .blank-controls {
        top: 12px;
        right: 12px;
    }
}

/* 窄屏/矮视口为固定主题按钮预留顶部安全区，避免覆盖较高的认证卡片 */
@media (width <= 360px), (height <= 700px) {
    .blank-layout {
        padding-top: 52px;
        box-sizing: border-box;
    }
}
</style>
