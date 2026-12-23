<template>
    <div class="page-container">
        <div class="welcome-section">
            <h1 class="welcome-title">
                欢迎使用爱发电助手
            </h1>
            <div
                v-if="userStore.isLoggedIn"
                class="welcome-actions"
            >
                <p class="welcome-greeting">
                    欢迎回来，<span class="welcome-name">{{ userStore.userInfo?.nickname || '用户' }}</span>！
                </p>
                <CaomeiCard
                    v-if="userStore.isAdmin"
                    class="action-card"
                    variant="elevated"
                >
                    <p class="action-text">
                        你是管理员，可以访问管理页面
                    </p>
                    <CaomeiButton
                        variant="primary"
                        size="lg"
                        class="action-button"
                        @click="handleAdminPage"
                    >
                        <template #icon>
                            <ShieldCheck
                                :size="20"
                                aria-hidden="true"
                            />
                        </template>
                        前往管理页面
                    </CaomeiButton>
                </CaomeiCard>
                <CaomeiCard
                    class="action-card"
                    variant="elevated"
                >
                    <p class="action-text">
                        立即支持我们的工作
                    </p>
                    <CaomeiButton
                        variant="primary"
                        size="lg"
                        class="action-button"
                        @click="handleCheckoutPage"
                    >
                        <template #icon>
                            <Heart
                                :size="20"
                                aria-hidden="true"
                            />
                        </template>
                        前往赞助页面
                    </CaomeiButton>
                </CaomeiCard>
            </div>
            <div
                v-else
                class="login-section"
            >
                <p class="action-text">
                    请先登录以使用完整功能
                </p>
                <CaomeiButton
                    variant="primary"
                    size="lg"
                    class="action-button"
                    @click="handleLogin"
                >
                    <template #icon>
                        <LogIn
                            :size="20"
                            aria-hidden="true"
                        />
                    </template>
                    登录
                </CaomeiButton>
            </div>
        </div>
    </div>
</template>

<script lang="ts" setup>
import { Heart, LogIn, ShieldCheck } from '@lucide/vue'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()

const handleLogin = () => {
    navigateTo('/login')
}

const handleAdminPage = () => {
    navigateTo('/admin/orders')
}

const handleCheckoutPage = () => {
    navigateTo('/checkout')
}
</script>

<style lang="scss" scoped>
.page-container {
    width: 100%;
    max-width: 900px;
    margin: 0 auto;
    padding: 32px 24px;
    box-sizing: border-box;
}

.welcome-section {
    text-align: center;
}

.welcome-title {
    margin: 0 0 32px;
    color: var(--caomei-color-primary);
    font-size: 2.25rem;
    font-weight: 700;
    line-height: 1.3;
    letter-spacing: 1px;
    text-shadow: var(--app-welcome-title-shadow);
}

.welcome-actions {
    display: flex;
    flex-direction: column;
    gap: 16px;
    align-items: center;
}

.welcome-greeting {
    margin: 0;
    font-size: 1.125rem;
    line-height: 1.6;
}

.welcome-name {
    color: var(--caomei-color-primary);
    font-weight: 700;
}

.action-card {
    width: 100%;
    max-width: 480px;
    text-align: center;
}

.action-text {
    margin: 0 0 16px;
    font-size: 1rem;
    line-height: 1.6;
}

.action-button {
    min-width: 200px;
    letter-spacing: 1px;
}

.login-section {
    padding: 16px;
}

@media (width <= 600px) {
    .page-container {
        padding: 16px;
    }

    .welcome-title {
        font-size: 1.75rem;
    }
}
</style>
