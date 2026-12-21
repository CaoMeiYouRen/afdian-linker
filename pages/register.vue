<template>
    <AuthPageCard title="注册">
        <template #icon>
            <UserPlus
                :size="36"
                aria-hidden="true"
            />
        </template>

        <CaomeiForm
            class="auth-form"
            novalidate
            @submit="handleSubmit"
        >
            <div class="auth-body">
                <CaomeiTooltip
                    content="用户名注册后不可修改"
                    :delay-duration="300"
                >
                    <CaomeiTooltipTrigger
                        as-child
                        unstyled
                    >
                        <CaomeiFormItem
                            label="用户名"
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
                                    placeholder="请输入用户名"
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
                    </CaomeiTooltipTrigger>
                    <CaomeiTooltipContent side="top">
                        用户名注册后不可修改
                    </CaomeiTooltipContent>
                </CaomeiTooltip>

                <CaomeiTooltip
                    content="昵称可随时修改"
                    :delay-duration="300"
                >
                    <CaomeiTooltipTrigger
                        as-child
                        unstyled
                    >
                        <CaomeiFormItem
                            label="昵称"
                            name="nickname"
                            :model-value="form.nickname"
                            :validate="validateNickname"
                            required
                        >
                            <template #default="field">
                                <CaomeiInput
                                    :id="field.id"
                                    v-model="form.nickname"
                                    :name="field.name"
                                    autocomplete="nickname"
                                    placeholder="请输入昵称"
                                    :invalid="field.invalid"
                                    :required="field.required"
                                    :aria-required="field['aria-required']"
                                    :aria-labelledby="field['aria-labelledby']"
                                    :aria-describedby="field['aria-describedby']"
                                >
                                    <template #prefix>
                                        <UserRound
                                            :size="18"
                                            aria-hidden="true"
                                        />
                                    </template>
                                </CaomeiInput>
                            </template>
                        </CaomeiFormItem>
                    </CaomeiTooltipTrigger>
                    <CaomeiTooltipContent side="top">
                        昵称可随时修改
                    </CaomeiTooltipContent>
                </CaomeiTooltip>

                <CaomeiFormItem
                    label="邮箱"
                    name="email"
                    :model-value="form.email"
                    :validate="validateEmail"
                    required
                >
                    <template #default="field">
                        <CaomeiInput
                            :id="field.id"
                            v-model="form.email"
                            :name="field.name"
                            type="email"
                            autocomplete="email"
                            placeholder="请输入邮箱"
                            :invalid="field.invalid"
                            :required="field.required"
                            :aria-required="field['aria-required']"
                            :aria-labelledby="field['aria-labelledby']"
                            :aria-describedby="field['aria-describedby']"
                        >
                            <template #prefix>
                                <Mail
                                    :size="18"
                                    aria-hidden="true"
                                />
                            </template>
                        </CaomeiInput>
                    </template>
                </CaomeiFormItem>

                <CaomeiFormItem
                    label="密码"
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
                            autocomplete="new-password"
                            placeholder="请输入密码"
                            :invalid="field.invalid"
                            :required="field.required"
                            :aria-required="field['aria-required']"
                            :aria-labelledby="field['aria-labelledby']"
                            :aria-describedby="field['aria-describedby']"
                        />
                    </template>
                </CaomeiFormItem>

                <CaomeiFormItem
                    label="确认密码"
                    name="confirmPassword"
                    :model-value="form.confirmPassword"
                    :validate="validateConfirmPassword"
                    required
                >
                    <template #default="field">
                        <CaomeiPassword
                            :id="field.id"
                            v-model="form.confirmPassword"
                            :name="field.name"
                            autocomplete="new-password"
                            placeholder="请再次输入密码"
                            :invalid="field.invalid"
                            :required="field.required"
                            :aria-required="field['aria-required']"
                            :aria-labelledby="field['aria-labelledby']"
                            :aria-describedby="field['aria-describedby']"
                        />
                    </template>
                </CaomeiFormItem>
            </div>

            <div class="auth-actions">
                <CaomeiButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    block
                    :loading="loading"
                    class="auth-btn"
                >
                    注册
                </CaomeiButton>
            </div>

            <div class="auth-footer">
                <CaomeiButton
                    variant="ghost"
                    tone="primary"
                    class="auth-link"
                    @click="goToLogin"
                >
                    已有账号？去登录
                </CaomeiButton>
            </div>
        </CaomeiForm>
    </AuthPageCard>
</template>

<script setup lang="ts">
definePageMeta({
    layout: 'blank',
})

import { useToast as useCaomeiToast } from 'caomei-ui'
import { Mail, User, UserPlus, UserRound } from '@lucide/vue'

const toast = useCaomeiToast()
const form = reactive({
    username: '',
    nickname: '',
    email: '',
    password: '',
    confirmPassword: '',
})
const loading = ref(false)

function validateUsername(value: unknown) {
    return value ? '' : '用户名不能为空'
}

function validateNickname(value: unknown) {
    return value ? '' : '昵称不能为空'
}

function validateEmail(value: unknown) {
    const email = typeof value === 'string' ? value : ''
    if (!email) {
        return '邮箱不能为空'
    }
    return /.+@.+\..+/.test(email) ? '' : '邮箱格式不正确'
}

function validatePassword(value: unknown) {
    const password = typeof value === 'string' ? value : ''
    if (!password) {
        return '密码不能为空'
    }
    return password.length >= 6 ? '' : '密码长度至少为6位'
}

function validateConfirmPassword(value: unknown) {
    const confirmPassword = typeof value === 'string' ? value : ''
    if (!confirmPassword) {
        return '请确认密码'
    }
    return confirmPassword === form.password ? '' : '两次输入的密码不一致'
}

async function handleSubmit() {
    if (form.password !== form.confirmPassword) {
        toast.warning({
            title: '警告',
            description: '两次输入的密码不一致',
            duration: 5000,
        })
        return
    }
    loading.value = true
    try {
        const { data, error } = await useFetch('/api/auth/register', {
            method: 'POST',
            body: {
                username: form.username,
                nickname: form.nickname,
                email: form.email,
                password: form.password,
            },
        })
        if (data.value?.statusCode === 200) {
            toast.success({
                title: '注册成功',
                description: '注册成功，请查收验证邮件',
                duration: 3000,
            })
            navigateTo('/login')
            return
        }
        throw new Error(getErrorMessage(error.value) || '注册失败')
    } catch (error: any) {
        console.error(error)
        toast.danger({
            title: '错误',
            description: error.message || '注册失败',
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}

function goToLogin() {
    navigateTo('/login')
}
</script>

<style lang="scss" scoped>
.auth-form {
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

.auth-body {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 0 24px;
}

.auth-actions {
    padding: 16px 24px 0;
}

.auth-footer {
    display: flex;
    justify-content: center;
    padding: 12px 24px 24px;
}

.auth-btn {
    --caomei-button-height: 52px;
    --caomei-button-radius: 8px;
    --caomei-button-font-size: 16px;
    --caomei-button-padding-x: 16px;

    font-weight: 500;
    letter-spacing: 2px;
}

.auth-link {
    --caomei-button-height: 36px;
    --caomei-button-padding-x: 12px;
}

@media (width <= 600px) {
    .auth-body {
        padding: 0 12px;
    }

    .auth-actions {
        padding: 16px 12px 0;
    }

    .auth-footer {
        padding: 8px 12px 16px;
    }

    .auth-btn {
        --caomei-button-height: 44px;
    }
}
</style>
