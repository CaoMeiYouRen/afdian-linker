<template>
    <div class="page-container">
        <div
            v-if="loading"
            class="profile-loading"
        >
            <CaomeiProgressSpinner
                size="lg"
                :stroke-width="7"
                class="profile-spinner"
            />
        </div>
        <CaomeiCard
            v-else
            class="profile-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h1 class="card-title">
                    个人资料
                </h1>
            </div>
            <div class="profile-list">
                <div class="profile-row">
                    <User
                        :size="20"
                        class="profile-icon"
                        aria-hidden="true"
                    />
                    <div class="profile-content">
                        <span class="profile-label">用户名</span>
                        <span class="profile-value">{{ userStore.userInfo?.username }}</span>
                    </div>
                </div>

                <div
                    v-if="userStore.userInfo?.auth0Id"
                    class="profile-row"
                >
                    <Fingerprint
                        :size="20"
                        class="profile-icon"
                        aria-hidden="true"
                    />
                    <div class="profile-content">
                        <span class="profile-label">Auth0Id</span>
                        <span class="profile-value profile-value--break">{{ userStore.userInfo?.auth0Id }}</span>
                    </div>
                </div>

                <div
                    v-if="userStore.userInfo?.oauthId"
                    class="profile-row"
                >
                    <Fingerprint
                        :size="20"
                        class="profile-icon"
                        aria-hidden="true"
                    />
                    <div class="profile-content">
                        <span class="profile-label">OAuthID</span>
                        <span class="profile-value profile-value--break">{{ userStore.userInfo?.oauthId }}</span>
                    </div>
                </div>

                <div class="profile-row">
                    <IdCard
                        :size="20"
                        class="profile-icon"
                        aria-hidden="true"
                    />
                    <div class="profile-content">
                        <span class="profile-label">昵称</span>
                        <span class="profile-value">
                            {{ userStore.userInfo?.nickname }}
                            <CaomeiTooltip>
                                <CaomeiTooltipTrigger
                                    as-child
                                    unstyled
                                >
                                    <CaomeiButton
                                        icon-only
                                        variant="ghost"
                                        tone="primary"
                                        label="修改昵称"
                                        class="inline-action"
                                        @click="openNicknameDialog"
                                    >
                                        <template #icon>
                                            <Pencil
                                                :size="16"
                                                aria-hidden="true"
                                            />
                                        </template>
                                    </CaomeiButton>
                                </CaomeiTooltipTrigger>
                                <CaomeiTooltipContent side="top">
                                    修改昵称
                                </CaomeiTooltipContent>
                            </CaomeiTooltip>
                        </span>
                    </div>
                </div>

                <div class="profile-row">
                    <Mail
                        :size="20"
                        class="profile-icon"
                        aria-hidden="true"
                    />
                    <div class="profile-content">
                        <span class="profile-label">邮箱</span>
                        <span class="profile-value">
                            {{ userStore.userInfo?.email }}
                            <CaomeiTag
                                v-if="userStore.userInfo?.emailVerified"
                                tone="success"
                                variant="soft"
                                size="sm"
                                rounded
                            >
                                已验证
                            </CaomeiTag>
                            <CaomeiTag
                                v-else
                                tone="warning"
                                variant="soft"
                                size="sm"
                                rounded
                            >
                                未验证
                            </CaomeiTag>
                            <CaomeiTooltip>
                                <CaomeiTooltipTrigger
                                    as-child
                                    unstyled
                                >
                                    <CaomeiButton
                                        icon-only
                                        variant="ghost"
                                        tone="primary"
                                        label="修改邮箱"
                                        class="inline-action"
                                        @click="openEmailDialog"
                                    >
                                        <template #icon>
                                            <Pencil
                                                :size="16"
                                                aria-hidden="true"
                                            />
                                        </template>
                                    </CaomeiButton>
                                </CaomeiTooltipTrigger>
                                <CaomeiTooltipContent side="top">
                                    修改邮箱
                                </CaomeiTooltipContent>
                            </CaomeiTooltip>
                            <CaomeiTooltip
                                v-if="!userStore.userInfo?.emailVerified"
                            >
                                <CaomeiTooltipTrigger
                                    as-child
                                    unstyled
                                >
                                    <CaomeiButton
                                        icon-only
                                        variant="ghost"
                                        tone="primary"
                                        label="发送验证邮件"
                                        :loading="emailVerifyLoading"
                                        class="inline-action"
                                        @click="handleSendVerifyEmail"
                                    >
                                        <template #icon>
                                            <Send
                                                :size="16"
                                                aria-hidden="true"
                                            />
                                        </template>
                                    </CaomeiButton>
                                </CaomeiTooltipTrigger>
                                <CaomeiTooltipContent side="top">
                                    发送验证邮件
                                </CaomeiTooltipContent>
                            </CaomeiTooltip>
                        </span>
                    </div>
                </div>

                <div
                    v-if="userStore.isAdmin"
                    class="profile-row"
                >
                    <ShieldCheck
                        :size="20"
                        class="profile-icon"
                        aria-hidden="true"
                    />
                    <div class="profile-content">
                        <span class="profile-label">角色</span>
                        <span class="profile-value">{{ userStore.isAdmin ? '管理员' : '普通用户' }}</span>
                    </div>
                </div>

                <div class="profile-row">
                    <Clock
                        :size="20"
                        class="profile-icon"
                        aria-hidden="true"
                    />
                    <div class="profile-content">
                        <span class="profile-label">注册时间</span>
                        <span class="profile-value">{{ formatDate(userStore.userInfo?.createdAt || '') }}</span>
                    </div>
                </div>
            </div>
            <div class="profile-footer">
                <CaomeiButton
                    variant="primary"
                    @click="handleChangePassword"
                >
                    <template #icon>
                        <KeyRound
                            :size="18"
                            aria-hidden="true"
                        />
                    </template>
                    修改密码
                </CaomeiButton>
            </div>
        </CaomeiCard>

        <CaomeiDialog
            v-model:open="showNicknameDialog"
            title="修改昵称"
            size="sm"
        >
            <CaomeiFormItem
                label="新昵称"
                name="newNickname"
                :model-value="newNickname"
                required
            >
                <template #default="field">
                    <CaomeiInput
                        :id="field.id"
                        v-model="newNickname"
                        :name="field.name"
                        autocomplete="nickname"
                        placeholder="请输入新昵称"
                        :aria-labelledby="field['aria-labelledby']"
                    />
                </template>
            </CaomeiFormItem>
            <template #footer>
                <CaomeiButton
                    variant="ghost"
                    @click="showNicknameDialog = false"
                >
                    取消
                </CaomeiButton>
                <CaomeiButton
                    variant="primary"
                    :loading="loading"
                    @click="handleUpdateNickname"
                >
                    确认
                </CaomeiButton>
            </template>
        </CaomeiDialog>

        <CaomeiDialog
            v-model:open="showEmailDialog"
            title="修改邮箱"
            size="sm"
        >
            <CaomeiFormItem
                label="新邮箱"
                name="newEmail"
                :model-value="newEmail"
                required
            >
                <template #default="field">
                    <CaomeiInput
                        :id="field.id"
                        v-model="newEmail"
                        :name="field.name"
                        type="email"
                        autocomplete="email"
                        placeholder="请输入新邮箱"
                        :aria-labelledby="field['aria-labelledby']"
                    />
                </template>
            </CaomeiFormItem>
            <template #footer>
                <CaomeiButton
                    variant="ghost"
                    @click="showEmailDialog = false"
                >
                    取消
                </CaomeiButton>
                <CaomeiButton
                    variant="primary"
                    :loading="emailLoading"
                    @click="handleUpdateEmail"
                >
                    确认
                </CaomeiButton>
            </template>
        </CaomeiDialog>
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useToast as useCaomeiToast } from 'caomei-ui'
import {
    Clock,
    Fingerprint,
    IdCard,
    KeyRound,
    Mail,
    Pencil,
    Send,
    ShieldCheck,
    User,
} from '@lucide/vue'
import { useUserStore } from '@/stores/user'
import { formatDate } from '@/utils/format'

definePageMeta({
    // middleware: ['auth'],
})

const toast = useCaomeiToast()
const userStore = useUserStore()

const showNicknameDialog = ref(false)
const newNickname = ref('')
const loading = ref(false)

const showEmailDialog = ref(false)
const newEmail = ref('')
const emailLoading = ref(false)
const emailVerifyLoading = ref(false)
const profileOverrides = ref<{ nickname?: string, email?: string, emailVerified?: boolean }>({})

async function refreshUserInfoWithOverrides(overrides: { nickname?: string, email?: string, emailVerified?: boolean }) {
    const previousInfo = userStore.userInfo
    await userStore.fetchUserInfo()
    const baseInfo = userStore.userInfo || previousInfo
    if (!baseInfo) {
        return
    }
    profileOverrides.value = { ...profileOverrides.value, ...overrides }
    userStore.setUserInfo({
        ...baseInfo,
        ...profileOverrides.value,
    })
}

const openNicknameDialog = () => {
    newNickname.value = userStore.userInfo?.nickname || ''
    showNicknameDialog.value = true
}

const openEmailDialog = () => {
    newEmail.value = userStore.userInfo?.email || ''
    showEmailDialog.value = true
}

const handleUpdateNickname = async () => {
    if (!newNickname.value) {
        return
    }
    loading.value = true
    try {
        const { data, error } = await useFetch('/api/user/nickname', {
            method: 'POST',
            body: { nickname: newNickname.value },
        })
        if (data.value?.statusCode !== 200) {
            throw new Error(getErrorMessage(error.value) || '修改失败')
        }
        await refreshUserInfoWithOverrides({ nickname: newNickname.value.trim() })
        toast.success({
            title: '成功',
            description: '修改成功',
            duration: 3000,
        })
        showNicknameDialog.value = false
    } catch (error: any) {
        toast.danger({
            title: '错误',
            description: error?.message || '修改失败',
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}

const handleUpdateEmail = async () => {
    if (!newEmail.value) {
        return
    }
    emailLoading.value = true
    try {
        const { data, error } = await useFetch('/api/user/email', {
            method: 'POST',
            body: { email: newEmail.value },
        })
        if (data.value?.statusCode !== 200) {
            throw new Error(getErrorMessage(error.value) || '邮箱修改失败')
        }
        await refreshUserInfoWithOverrides({ email: newEmail.value.trim(), emailVerified: false })
        toast.success({
            title: '成功',
            description: '邮箱修改成功，请查收验证邮件',
            duration: 3000,
        })
        showEmailDialog.value = false
    } catch (error: any) {
        toast.danger({
            title: '错误',
            description: error?.message || '邮箱修改失败',
            duration: 5000,
        })
    } finally {
        emailLoading.value = false
    }
}

const handleSendVerifyEmail = async () => {
    emailVerifyLoading.value = true
    try {
        const { data, error } = await useFetch('/api/user/email-verify', { method: 'POST' })
        if (data.value?.statusCode !== 200) {
            throw new Error(getErrorMessage(error.value) || '发送失败')
        }
        toast.success({
            title: '成功',
            description: '验证邮件已发送，请查收',
            duration: 3000,
        })
    } catch (error: any) {
        toast.danger({
            title: '错误',
            description: error?.message || '发送失败',
            duration: 5000,
        })
    } finally {
        emailVerifyLoading.value = false
    }
}

const handleChangePassword = () => {
    navigateTo('/change-password')
}

onMounted(async () => {
    if (userStore.userInfo) {
        return
    }
    loading.value = true
    userStore.fetchUserInfo()
        .catch((error) => {
            toast.danger({
                title: '错误',
                description: error?.message || '获取用户信息失败',
                duration: 5000,
            })
            navigateTo('/login')
        }).finally(() => {
            loading.value = false
        })
})
</script>

<style lang="scss" scoped>
.page-container {
    width: 100%;
    max-width: 760px;
    margin: 0 auto;
    padding: 24px;
    box-sizing: border-box;
}

.profile-loading {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 400px;
}

.profile-spinner {
    --caomei-progress-spinner-size: 64px;
    --caomei-progress-spinner-stroke: 7px;
}

.profile-card {
    width: 100%;
}

.card-header {
    padding: 20px 24px 0;
}

.card-title {
    margin: 0;
    font-size: 1.375rem;
    font-weight: 700;
    line-height: 1.4;
}

.profile-list {
    display: flex;
    flex-direction: column;
    padding: 8px 24px 16px;
}

.profile-row {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 12px 0;
    border-bottom: 1px solid var(--caomei-color-border);
}

.profile-row:last-child {
    border-bottom: 0;
}

.profile-icon {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--caomei-color-primary);
}

.profile-content {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
}

.profile-label {
    color: var(--caomei-color-text-muted);
    font-size: 13px;
    line-height: 1.4;
}

.profile-value {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    line-height: 1.5;
    overflow-wrap: anywhere;
}

.profile-value--break {
    word-break: break-all;
}

.inline-action {
    --caomei-button-height: 28px;
    --caomei-button-padding-x: 6px;
}

.profile-footer {
    display: flex;
    justify-content: flex-end;
    padding: 4px 24px 24px;
}

@media (width <= 600px) {
    .page-container {
        padding: 12px;
    }

    .card-header {
        padding: 16px 16px 0;
    }

    .profile-list {
        padding: 8px 16px 12px;
    }

    .profile-footer {
        padding: 4px 16px 16px;
    }
}
</style>
