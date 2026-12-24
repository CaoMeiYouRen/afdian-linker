<template>
    <div class="callback-page">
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
                {{ t('auth.oauthCallback.loadingTitle') }}
            </h2>
            <p class="callback-description">
                {{ t('auth.oauthCallback.loadingDescription') }}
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
import { useToast as useCaomeiToast } from 'caomei-ui'
import { useTimeoutFn } from '@vueuse/core'
import { useUserStore } from '@/stores/user'

definePageMeta({
    layout: 'blank',
})

const route = useRoute()
const loading = ref(true)
const status = ref<'success' | 'fail'>('fail')
const message = ref('')
const toast = useCaomeiToast()
usePageSeo('oauthCallback')
const { t } = useI18n()
const localePath = useLocalePath()
const userStore = useUserStore()

async function handleOAuthCallback() {
    try {
        const { status: urlStatus, message: urlMessage } = route.query

        if (urlStatus === 'success') {
            status.value = 'success'
            message.value = t('errors.AUTH_OAUTH_SUCCEEDED')

            // 获取用户信息
            await userStore.fetchUserInfo()

            useTimeoutFn(() => {
                if (userStore.userInfo?.initialPassword) {
                    toast.warning({
                        title: t('common.warning'),
                        description: t('errors.AUTH_OAUTH_INITIAL_PASSWORD_WARNING'),
                        duration: 5000,
                    })
                    navigateTo(localePath('/change-password'))
                } else {
                    navigateTo(localePath('/'))
                }
            }, 1500)
            return
        }

        // 处理失败情况
        status.value = 'fail'
        message.value = (urlMessage as string) || t('errors.AUTH_OAUTH_FAILED_REDIRECT')
        toast.danger({
            title: t('common.error'),
            description: message.value,
            duration: 5000,
        })

        useTimeoutFn(() => {
            navigateTo(localePath('/login'))
        }, 2000)
    } catch (err: any) {
        status.value = 'fail'
        message.value = err?.message || t('errors.AUTH_OAUTH_FAILED_REDIRECT')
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

onMounted(handleOAuthCallback)
</script>

<style lang="scss" scoped>
.callback-page {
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
