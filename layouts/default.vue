<template>
    <div v-if="userStore.isReady" class="app-shell">
        <div
            v-if="drawer"
            class="app-sidebar-backdrop"
            aria-hidden="true"
            @click="drawer = false"
        />
        <aside
            class="app-sidebar"
            :class="{'is-open': drawer}"
        >
            <nav
                class="app-nav"
                :aria-label="t('nav.mainNavLabel')"
            >
                <NuxtLink
                    v-for="item in primaryNavItems"
                    :key="item.to"
                    :to="localePath(item.to)"
                    class="app-nav-link"
                    :class="{'is-active': isActiveNav(item.to)}"
                    @click="handleNavClick"
                >
                    <component
                        :is="item.icon"
                        :size="18"
                        aria-hidden="true"
                    />
                    <span>{{ item.label }}</span>
                </NuxtLink>

                <template v-if="userStore.isLoggedIn">
                    <CaomeiDivider class="app-nav-divider" />
                    <NuxtLink
                        v-for="item in userNavItems"
                        :key="item.to"
                        :to="localePath(item.to)"
                        class="app-nav-link"
                        :class="{'is-active': isActiveNav(item.to)}"
                        @click="handleNavClick"
                    >
                        <component
                            :is="item.icon"
                            :size="18"
                            aria-hidden="true"
                        />
                        <span>{{ item.label }}</span>
                    </NuxtLink>
                </template>

                <template v-if="userStore.isAdmin">
                    <CaomeiDivider class="app-nav-divider" />
                    <div class="app-nav-section">
                        {{ t('nav.adminSection') }}
                    </div>
                    <NuxtLink
                        v-for="item in adminNavItems"
                        :key="item.to"
                        :to="localePath(item.to)"
                        class="app-nav-link"
                        :class="{'is-active': isActiveNav(item.to)}"
                        @click="handleNavClick"
                    >
                        <component
                            :is="item.icon"
                            :size="18"
                            aria-hidden="true"
                        />
                        <span>{{ item.label }}</span>
                    </NuxtLink>
                </template>

                <CaomeiDivider class="app-nav-divider" />
                <NuxtLink
                    :to="localePath('/about')"
                    class="app-nav-link"
                    :class="{'is-active': isActiveNav('/about')}"
                    @click="handleNavClick"
                >
                    <Info
                        :size="18"
                        aria-hidden="true"
                    />
                    <span>{{ t('nav.about') }}</span>
                </NuxtLink>
            </nav>
        </aside>

        <div class="app-main">
            <header class="app-header">
                <button
                    type="button"
                    class="app-nav-toggle"
                    :aria-label="t('nav.toggleNav')"
                    :aria-expanded="drawer"
                    @click="drawer = !drawer"
                >
                    <Menu
                        :size="22"
                        aria-hidden="true"
                    />
                </button>
                <span class="app-title">{{ t('common.appName') }}</span>
                <div class="app-header-actions">
                    <LanguageSwitcher class="app-header-lang" />
                    <ThemeToggle
                        variant="ghost"
                        class="app-header-btn"
                    />
                    <CaomeiButton
                        v-if="userStore.isLoggedIn"
                        variant="ghost"
                        class="app-header-btn"
                        @click="handleLogout"
                    >
                        <template #icon>
                            <LogOut
                                :size="18"
                                aria-hidden="true"
                            />
                        </template>
                        {{ t('nav.logout') }}
                    </CaomeiButton>
                    <CaomeiButton
                        v-else
                        variant="ghost"
                        class="app-header-btn"
                        @click="navigateTo(localePath('/login'))"
                    >
                        <template #icon>
                            <LogIn
                                :size="18"
                                aria-hidden="true"
                            />
                        </template>
                        {{ t('nav.login') }}
                    </CaomeiButton>
                </div>
            </header>
            <main class="app-content">
                <slot />
            </main>
        </div>
    </div>
    <div
        v-else
        class="app-loading"
    >
        <CaomeiProgressSpinner
            size="lg"
            :stroke-width="7"
            class="app-loading__spinner"
        />
    </div>
</template>

<script setup lang="ts">
import { useToast as useCaomeiToast } from 'caomei-ui'
import {
    ClipboardList,
    Heart,
    Home,
    Info,
    LogIn,
    LogOut,
    Menu,
    Package,
    ReceiptText,
    ShieldCheck,
    UserRound,
    Users,
    Webhook,
} from '@lucide/vue'
import { useUserStore } from '@/stores/user'

const drawer = ref(false)
const route = useRoute()
const localePath = useLocalePath()
const userStore = useUserStore()
const toast = useCaomeiToast()

// 确保登录状态已校验，避免布局抖动
await userStore.fetchUserInfo()

const { t } = useI18n()

const primaryNavItems = computed(() => [
    { to: '/', label: t('nav.home'), icon: Home },
])

const userNavItems = computed(() => [
    { to: '/checkout', label: t('nav.checkout'), icon: Heart },
    { to: '/orders', label: t('nav.orders'), icon: ClipboardList },
    { to: '/profile', label: t('nav.profile'), icon: UserRound },
])

const adminNavItems = computed(() => [
    { to: '/admin/orders', label: t('nav.adminOrders'), icon: ReceiptText },
    { to: '/admin/plans', label: t('nav.adminPlans'), icon: Package },
    { to: '/admin/users', label: t('nav.adminUsers'), icon: Users },
    { to: '/admin/verification-codes', label: t('nav.adminVerificationCodes'), icon: ShieldCheck },
    { to: '/admin/webhook-logs', label: t('nav.adminWebhookLogs'), icon: Webhook },
])

function isActiveNav(to: string) {
    const currentPath = route.path.replace(/^\/en(?=\/|$)/, '') || '/'
    if (to === '/') {
        return currentPath === '/'
    }
    return currentPath === to || currentPath.startsWith(`${to}/`)
}

function handleNavClick() {
    if (import.meta.client && window.innerWidth <= 900) {
        drawer.value = false
    }
}

const handleLogout = async () => {
    await useFetch('/api/auth/logout', { method: 'POST' })
    userStore.clearUserInfo()
    toast.success({
        title: t('common.success'),
        description: t('errors.AUTH_LOGOUT_SUCCESS'),
        duration: 3000,
    })
    navigateTo(localePath('/login'))
}
</script>

<style lang="scss" scoped>
.app-shell {
    min-height: 100vh;
    display: flex;
    background: var(--caomei-color-bg-elevated);
    color: var(--caomei-color-text);
}

.app-sidebar {
    display: none;
    flex: 0 0 240px;
    width: 240px;
    background: var(--caomei-color-bg);
    border-right: 1px solid var(--caomei-color-border);
    box-sizing: border-box;
    overflow-y: auto;
}

.app-sidebar.is-open {
    display: block;
}

.app-sidebar-backdrop {
    display: none;
}

.app-nav {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 16px 8px;
}

.app-nav-link {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 8px;
    color: var(--caomei-color-text);
    font-size: 14px;
    font-weight: 500;
    text-decoration: none;
    transition: background-color 0.15s ease, color 0.15s ease;
}

.app-nav-link:hover {
    background: var(--caomei-color-bg-elevated);
}

.app-nav-link.is-active {
    background: var(--caomei-color-bg-selected);
    color: var(--caomei-color-primary-text);
}

.app-nav-section {
    padding: 8px 12px 4px;
    color: var(--caomei-color-text-muted);
    font-size: 12px;
    font-weight: 600;
}

.app-nav-divider {
    margin: 8px 0;
}

.app-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
}

.app-header {
    height: 64px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 16px;
    background: var(--caomei-color-primary);
    color: var(--caomei-color-primary-foreground);
    box-shadow: 0 2px 4px rgb(0, 0, 0, 0.12);
    box-sizing: border-box;
}

.app-nav-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: inherit;
    cursor: pointer;
}

.app-nav-toggle:hover {
    background: color-mix(in srgb, var(--caomei-color-primary-foreground) 14%, transparent);
}

.app-title {
    font-size: 20px;
    font-weight: 500;
    letter-spacing: 0.5px;
    white-space: nowrap;
}

.app-header-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
}

.app-header-lang {
    --caomei-button-height: 36px;
}

.app-header-btn {
    --caomei-button-height: 36px;
    --caomei-button-padding-x: 10px;
    --caomei-button-text: var(--caomei-color-primary-foreground);
    --caomei-button-text-hover: var(--caomei-color-primary-foreground);
    --caomei-button-bg-hover: color-mix(in srgb, var(--caomei-color-primary-foreground) 14%, transparent);
    --caomei-button-bg-active: color-mix(in srgb, var(--caomei-color-primary-foreground) 20%, transparent);
}

.app-content {
    flex: 1;
    min-width: 0;
}

.app-loading {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
}

.app-loading__spinner {
    --caomei-progress-spinner-size: 128px;
}

@media (width <= 600px) {
    .app-title {
        display: none;
    }
}

@media (width <= 900px) {
    .app-sidebar {
        position: fixed;
        top: 0;
        bottom: 0;
        left: 0;
        z-index: 40;
        box-shadow: 4px 0 24px rgb(0, 0, 0, 0.18);
    }

    .app-sidebar-backdrop {
        display: block;
        position: fixed;
        inset: 0;
        z-index: 30;
        background: rgb(0, 0, 0, 0.4);
    }

    .app-content {
        min-width: 0;
    }
}
</style>
