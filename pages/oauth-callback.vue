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
                正在处理 OAuth 登录...
            </h2>
            <p class="callback-description">
                请稍等片刻...
            </p>
        </div>
        <CaomeiResult
            v-else
            :status="status === 'success' ? 'success' : 'danger'"
            :title="status === 'success' ? '登录成功' : '登录失败'"
            :description="message || (status === 'success' ? '正在跳转...' : '登录失败，正在跳转到登录页...')"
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
const userStore = useUserStore()

async function handleOAuthCallback() {
    try {
        const { status: urlStatus, message: urlMessage } = route.query

        if (urlStatus === 'success') {
            status.value = 'success'
            message.value = 'OAuth 登录成功，正在跳转...'

            // 获取用户信息
            await userStore.fetchUserInfo()

            useTimeoutFn(() => {
                if (userStore.userInfo?.initialPassword) {
                    toast.warning({
                        title: '警告',
                        description: '为了您的账户安全，请设置登录密码',
                        duration: 5000,
                    })
                    navigateTo('/change-password')
                } else {
                    navigateTo('/')
                }
            }, 1500)
            return
        }

        // 处理失败情况
        status.value = 'fail'
        message.value = (urlMessage as string) || 'OAuth 登录失败，正在跳转到登录页...'
        toast.danger({
            title: '错误',
            description: message.value,
            duration: 5000,
        })

        useTimeoutFn(() => {
            navigateTo('/login')
        }, 2000)
    } catch (err: any) {
        status.value = 'fail'
        message.value = err?.message || 'OAuth 登录失败，正在跳转到登录页...'
        toast.danger({
            title: '错误',
            description: message.value,
            duration: 5000,
        })
        useTimeoutFn(() => {
            navigateTo('/login')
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
