<template>
    <div class="login-container">
        <CaomeiCard
            class="login-card"
            variant="elevated"
            padding="none"
        >
            <div class="login-header">
                <Link2
                    :size="36"
                    class="login-header__icon"
                    aria-hidden="true"
                />
                <h1 class="login-header__title">
                    {{ t('auth.login.title') }}
                </h1>
            </div>

            <CaomeiForm
                class="login-form"
                novalidate
                @submit="handleSubmit"
            >
                <div class="login-body">
                    <CaomeiFormItem
                        :label="t('auth.login.username')"
                        name="username"
                        :model-value="form.username"
                        :validate="validateUsername"
                        required
                    >
                        <template #default="field">
                            <CaomeiInput
                                :id="field.id"
                                v-model="form.username"
                                :name="field.name"
                                autocomplete="username"
                                :placeholder="t('auth.login.usernamePlaceholder')"
                                :invalid="field.invalid"
                                :required="field.required"
                                :aria-required="field['aria-required']"
                                :aria-labelledby="field['aria-labelledby']"
                                :aria-describedby="field['aria-describedby']"
                            >
                                <template #prefix>
                                    <User
                                        :size="18"
                                        aria-hidden="true"
                                    />
                                </template>
                            </CaomeiInput>
                        </template>
                    </CaomeiFormItem>

                    <CaomeiFormItem
                        :label="t('auth.login.password')"
                        name="password"
                        :model-value="form.password"
                        :validate="validatePassword"
                        required
                    >
                        <template #default="field">
                            <CaomeiPassword
                                :id="field.id"
                                v-model="form.password"
                                :name="field.name"
                                autocomplete="current-password"
                                :placeholder="t('auth.login.passwordPlaceholder')"
                                :invalid="field.invalid"
                                :required="field.required"
                                :aria-required="field['aria-required']"
                                :aria-labelledby="field['aria-labelledby']"
                                :aria-describedby="field['aria-describedby']"
                            />
                        </template>
                    </CaomeiFormItem>
                </div>

                <div class="login-actions">
                    <CaomeiButton
                        type="submit"
                        variant="primary"
                        size="lg"
                        block
                        :loading="loading"
                        class="login-btn"
                    >
                        {{ t('auth.login.submit') }}
                    </CaomeiButton>

                    <CaomeiButton
                        v-if="enableAuth0"
                        variant="primary"
                        tone="success"
                        size="lg"
                        block
                        wrap
                        :loading="auth0Loading"
                        class="login-btn"
                        @click="handleAuth0Login"
                    >
                        {{ t('auth.login.oauthWith', {provider: auth0ButtonText}) }}
                    </CaomeiButton>

                    <CaomeiButton
                        v-if="enableOAuth"
                        variant="primary"
                        size="lg"
                        block
                        wrap
                        :loading="oauthLoading"
                        class="login-btn oauth-btn"
                        @click="handleOAuthLogin"
                    >
                        <template #icon>
                            <KeyRound
                                :size="18"
                                aria-hidden="true"
                            />
                        </template>
                        {{ t('auth.login.oauthWith', {provider: oauthProviderName}) }}
                    </CaomeiButton>
                </div>

                <div class="login-footer">
                    <CaomeiButton
                        variant="ghost"
                        tone="primary"
                        class="login-link"
                        @click="goToRegister"
                    >
                        {{ t('auth.login.noAccount') }}{{ t('auth.login.goRegister') }}
                    </CaomeiButton>
                    <CaomeiButton
                        variant="ghost"
                        tone="neutral"
                        class="login-link login-link--secondary"
                        @click="goToForgot"
                    >
                        {{ t('auth.login.forgot') }}
                    </CaomeiButton>
                </div>
            </CaomeiForm>
        </CaomeiCard>
    </div>
</template>

<script setup lang="ts">
definePageMeta({
    layout: 'blank',
})

import { useToast as useCaomeiToast } from 'caomei-ui'
import { KeyRound, Link2, User } from '@lucide/vue'
import { reactive, ref, onMounted } from 'vue'
import { useAuth0, type Auth0VueClient } from '@auth0/auth0-vue'
import { useUserStore } from '@/stores/user'
import { enableAuth0 } from '@/plugins/auth0.client'

const userStore = useUserStore()
const toast = useCaomeiToast()
const { t } = useI18n()
const localePath = useLocalePath()

const form = reactive({
    username: '',
    password: '',
})
const loading = ref(false)
const auth0Loading = ref(false)
const oauthLoading = ref(false)
const auth0 = ref<any>(null)

// 只在客户端初始化 Auth0
if (import.meta.client) {
    try {
        auth0.value = useAuth0()
    } catch (error) {
        console.warn('Auth0 not available:', error)
    }
}

// 使用顶层 useFetch 进行 SSR 优化
const { data: auth0ConnectionsData } = await useFetch('/api/auth/auth0-connections')
const { data: oauthConfigData } = await useFetch('/api/auth/oauth-config')

// 使用计算属性
const auth0Connections = computed(() => (Array.isArray(auth0ConnectionsData.value?.data?.connections) ? auth0ConnectionsData.value.data.connections : []))
const enableOAuth = computed(() => oauthConfigData.value?.data?.enabled || false)
const oauthProviderName = computed(() => oauthConfigData.value?.data?.providerName || 'OAuth')

function validateUsername(value: unknown) {
    return value ? '' : t('auth.login.usernameRequired')
}

function validatePassword(value: unknown) {
    return value ? '' : t('auth.login.passwordRequired')
}

async function handleAuth0Login() {
    auth0Loading.value = true
    try {
        if (!auth0.value) {
            throw new Error(t('errors.AUTH_AUTH0_NOT_INITIALIZED'))
        }
        const { loginWithRedirect, isAuthenticated } = auth0.value

        if (isAuthenticated.value) {
            // 已登录，直接跳转到回调页面
            navigateTo(localePath('/auth0-callback'))
            return
        }
        // 跳转到 Auth0 登录，回调到 /auth0-callback
        await loginWithRedirect({
            authorizationParams: {
                // connection: 'github',
                redirect_uri: `${window.location.origin}/auth0-callback`,
            },
        })
    } catch (error: any) {
        console.error(error)
        toast.danger({
            title: t('common.error'),
            description: error?.message || t('errors.AUTH_THIRD_PARTY_LOGIN_FAILED'),
            duration: 5000,
        })
    } finally {
        auth0Loading.value = false
    }
}

async function handleOAuthLogin() {
    oauthLoading.value = true
    try {
        // 直接跳转到 OAuth 授权端点
        await navigateTo('/api/auth/oauth-authorize', { external: true })
    } catch (error: any) {
        console.error(error)
        toast.danger({
            title: t('common.error'),
            description: error?.message || t('errors.AUTH_OAUTH_LOGIN_FAILED'),
            duration: 5000,
        })
    } finally {
        oauthLoading.value = false
    }
}

async function handleSubmit() {
    loading.value = true
    try {
        const { data, error } = await useFetch('/api/auth/login', {
            method: 'POST',
            body: form,
        })

        if (data.value?.statusCode === 200) {
            toast.success({
                title: t('common.success'),
                description: t('errors.AUTH_LOGIN_SUCCESS'),
                duration: 3000,
            })
            if (data.value.data?.requireEmailVerification) {
                toast.warning({
                    title: t('common.tip'),
                    description: t('errors.AUTH_EMAIL_UNVERIFIED_WARNING'),
                    duration: 5000,
                })
            }
            await userStore.fetchUserInfo()
            if (userStore.userInfo?.initialPassword) {
                toast.warning({
                    title: t('common.warning'),
                    description: t('errors.AUTH_INITIAL_PASSWORD_WARNING'),
                    duration: 5000,
                })
                navigateTo(localePath('/change-password'))
                return
            }
            navigateTo(localePath('/'))
            return
        }
        throw new Error(getErrorMessage(error.value) || t('errors.AUTH_LOGIN_FAILED'))
    } catch (error: any) {
        console.error(error)
        toast.danger({
            title: t('common.error'),
            description: error.message || t('errors.AUTH_LOGIN_FAILED'),
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}

const auth0ButtonText = computed(() => {
    if (auth0Connections.value.length === 0) {
        return t('errors.AUTH_THIRD_PARTY_ACCOUNT')
    }
    return auth0Connections.value.join('/')
})

function goToRegister() {
    navigateTo(localePath('/register'))
}

function goToForgot() {
    navigateTo(localePath('/forgot-password'))
}

</script>

<style lang="scss" scoped>
.login-container {
    min-height: 100vh;
    min-width: 100vw;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, #1976D2 0%, #764ba2 100%);
    padding: 20px;
    overflow-x: hidden;
}

.login-card {
    --caomei-card-radius: 16px;
    --caomei-card-bg: color-mix(in srgb, var(--caomei-color-bg) 95%, transparent);
    --caomei-card-shadow: var(--caomei-shadow-md);

    width: 100%;
    max-width: 600px;
    min-width: 320px;
    box-sizing: border-box;
    backdrop-filter: blur(10px);
    overflow: hidden;
}

.login-header {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 24px;
    color: var(--caomei-color-text);
}

.login-header__icon {
    flex-shrink: 0;
    color: var(--caomei-color-primary);
}

.login-header__title {
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    line-height: 1.25;
}

.login-form {
    --caomei-form-gap: 0;
    --caomei-font-size-md: 16px;
    --caomei-control-height-md: 48px;
    --caomei-input-radius: 8px;
    --caomei-form-item-label-font-size: 14px;
    --caomei-form-item-label-line-height: 1.4;
    --caomei-form-item-label-gap: 6px;
    --caomei-form-item-message-font-size: 12px;
    --caomei-form-item-message-line-height: 1.4;
    --caomei-form-item-message-gap: 4px;
}

.login-body {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 0 24px;
}

.login-actions {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px 24px 0;
}

.login-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 12px 24px 24px;
}

.login-btn {
    --caomei-button-height: 52px;
    --caomei-button-radius: 8px;
    --caomei-button-font-size: 16px;
    --caomei-button-padding-x: 16px;

    font-weight: 500;
    letter-spacing: 2px;
}

.oauth-btn {
    --caomei-button-bg: var(--caomei-color-primary);
    --caomei-button-fg: var(--caomei-color-primary-foreground);
}

.login-link {
    --caomei-button-height: 36px;
    --caomei-button-padding-x: 12px;
}

.login-link--secondary {
    --caomei-button-text: var(--caomei-color-primary-text);
}

@media (width <= 600px) {
    .login-container {
        padding: 8px;
    }

    .login-card {
        --caomei-card-radius: 0;
        --caomei-card-shadow: none;

        max-width: 100vw;
        min-width: 0;
    }

    .login-header {
        padding: 16px 12px;
    }

    .login-body {
        padding: 0 12px;
    }

    .login-actions {
        padding: 16px 12px 0;
    }

    .login-footer {
        padding: 8px 12px 16px;
    }

    .login-btn {
        --caomei-button-height: 44px;
    }
}
</style>
