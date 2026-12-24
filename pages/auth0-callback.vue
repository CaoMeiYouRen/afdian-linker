<template>
    <div class="auth0-callback-page">
        <div
            v-if="loading"
            class="callback-loading"
        >
            <CaomeiProgressSpinner
                size="lg"
                :stroke-width="7"
                class="callback-spinner"
            />
            <h2 class="callback-title">
                {{ t('auth.auth0Callback.loadingTitle') }}
            </h2>
            <p class="callback-description">
                {{ t('auth.auth0Callback.loadingDescription') }}
            </p>
        </div>
        <CaomeiResult
            v-else
            :status="status === 'success' ? 'success' : 'danger'"
            :title="status === 'success' ? t('auth.oauthCallback.successTitle') : t('auth.oauthCallback.failTitle')"
            :description="message || (status === 'success' ? t('errors.AUTH_REDIRECTING') : t('errors.AUTH_LOGIN_FAILED_REDIRECT'))"
            size="lg"
        />
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAuth0, type Auth0VueClient } from '@auth0/auth0-vue'
import { useToast as useCaomeiToast } from 'caomei-ui'
import { useTimeoutFn } from '@vueuse/core'
import { useUserStore } from '@/stores/user'

definePageMeta({
    layout: 'blank',
})

const loading = ref(true)
const status = ref<'success' | 'fail'>('fail')
const message = ref('')
const toast = useCaomeiToast()
usePageSeo('oauthCallback')
const { t } = useI18n()
const localePath = useLocalePath()
const userStore = useUserStore()

const auth0 = ref<Auth0VueClient>(null as any)
// 只在客户端初始化 Auth0
if (import.meta.client) {
    try {
        auth0.value = useAuth0()
    } catch (error) {
        console.warn('Auth0 not available:', error)
    }
}

async function handleAuth0Callback() {
    try {
        if (!auth0.value) {
            throw new Error(t('errors.AUTH_AUTH0_NOT_INITIALIZED'))
        }
        // 处理 Auth0 回调
        await auth0.value.getAccessTokenSilently()
        const token = auth0.value?.idTokenClaims?.__raw
        if (!token) {
            throw new Error(t('errors.AUTH_AUTH0_MISSING_ID_TOKEN'))
        }
        // 调用后端同步用户
        const { data, error } = await useFetch('/api/auth/auth0-login', {
            method: 'POST',
            body: { token },
        })
        if (data.value?.statusCode === 200) {
            status.value = 'success'
            message.value = t('auth.auth0Callback.successMessage')
            await userStore.fetchUserInfo()
            useTimeoutFn(() => {
                if (userStore.userInfo?.initialPassword) {
                    toast.warning({
                        title: t('common.warning'),
                        description: t('errors.AUTH_INITIAL_PASSWORD_WARNING'),
                        duration: 5000,
                    })
                    navigateTo(localePath('/change-password'))
                } else {
                    navigateTo(localePath('/'))
                }
            }, 1500)
            return
        }
        throw new Error(getErrorMessage(error.value) || t('errors.AUTH_THIRD_PARTY_LOGIN_FAILED'))
    } catch (err: any) {
        status.value = 'fail'
        message.value = err?.message || t('errors.AUTH_THIRD_PARTY_FAILED_REDIRECT')
        toast.danger({
            title: t('common.error'),
            description: message.value,
            duration: 5000,
        })
        useTimeoutFn(() => {
            navigateTo(localePath('/login'))
        }, 2000)
    } finally {
        loading.value = false
    }
}

onMounted(handleAuth0Callback)
</script>

<style lang="scss" scoped>
.auth0-callback-page {
    min-height: 60vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    box-sizing: border-box;
}

.callback-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
}

.callback-spinner {
    --caomei-progress-spinner-size: 64px;
    --caomei-progress-spinner-stroke: 7px;

    margin-bottom: 24px;
}

.callback-title {
    margin: 0 0 8px;
    font-size: 1.5rem;
    font-weight: 600;
    line-height: 1.4;
}

.callback-description {
    margin: 0;
    color: var(--caomei-color-text-muted);
    font-size: 1rem;
    line-height: 1.6;
}
</style>
