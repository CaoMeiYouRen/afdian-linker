<template>
    <AuthPageCard :title="t('auth.register.title')">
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
                    :content="t('auth.register.usernameHint')"
                    :delay-duration="300"
                >
                    <CaomeiTooltipTrigger
                        as-child
                        unstyled
                    >
                        <CaomeiFormItem
                            :label="t('auth.register.username')"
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
                                    :placeholder="t('auth.register.usernamePlaceholder')"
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
                        {{ t('auth.register.usernameHint') }}
                    </CaomeiTooltipContent>
                </CaomeiTooltip>

                <CaomeiTooltip
                    :content="t('auth.register.nicknameHint')"
                    :delay-duration="300"
                >
                    <CaomeiTooltipTrigger
                        as-child
                        unstyled
                    >
                        <CaomeiFormItem
                            :label="t('auth.register.nickname')"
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
                                    :placeholder="t('auth.register.nicknamePlaceholder')"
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
                        {{ t('auth.register.nicknameHint') }}
                    </CaomeiTooltipContent>
                </CaomeiTooltip>

                <CaomeiFormItem
                    :label="t('auth.register.email')"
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
                            :placeholder="t('auth.register.emailPlaceholder')"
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
                    :label="t('auth.register.password')"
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
                            :placeholder="t('auth.register.passwordPlaceholder')"
                            :invalid="field.invalid"
                            :required="field.required"
                            :aria-required="field['aria-required']"
                            :aria-labelledby="field['aria-labelledby']"
                            :aria-describedby="field['aria-describedby']"
                        />
                    </template>
                </CaomeiFormItem>

                <CaomeiFormItem
                    :label="t('auth.register.confirmPassword')"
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
                            :placeholder="t('auth.register.confirmPasswordPlaceholder')"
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
                    {{ t('auth.register.submit') }}
                </CaomeiButton>
            </div>

            <div class="auth-footer">
                <CaomeiButton
                    variant="ghost"
                    tone="primary"
                    class="auth-link"
                    @click="goToLogin"
                >
                    {{ t('auth.register.hasAccount') }}{{ t('auth.register.goLogin') }}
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
const { t } = useI18n()
const localePath = useLocalePath()
const form = reactive({
    username: '',
    nickname: '',
    email: '',
    password: '',
    confirmPassword: '',
})
const loading = ref(false)

function validateUsername(value: unknown) {
    return value ? '' : t('auth.login.usernameRequired')
}

function validateNickname(value: unknown) {
    return value ? '' : t('validation.nicknameRequired')
}

function validateEmail(value: unknown) {
    const email = typeof value === 'string' ? value : ''
    if (!email) {
        return t('validation.emailRequired')
    }
    return /.+@.+\..+/.test(email) ? '' : t('validation.emailInvalid')
}

function validatePassword(value: unknown) {
    const password = typeof value === 'string' ? value : ''
    if (!password) {
        return t('validation.passwordRequired')
    }
    return password.length >= 8 ? '' : t('validation.passwordTooShort', { count: 8 })
}

function validateConfirmPassword(value: unknown) {
    const confirmPassword = typeof value === 'string' ? value : ''
    if (!confirmPassword) {
        return t('validation.confirmPasswordRequired')
    }
    return confirmPassword === form.password ? '' : t('validation.passwordMismatch')
}

async function handleSubmit() {
    if (form.password !== form.confirmPassword) {
        toast.warning({
            title: t('common.warning'),
            description: t('validation.passwordMismatch'),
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
                title: t('common.success'),
                description: t('errors.AUTH_REGISTER_SUCCESS'),
                duration: 3000,
            })
            navigateTo(localePath('/login'))
            return
        }
        throw new Error(getErrorMessage(error.value) || t('errors.AUTH_REGISTER_FAILED'))
    } catch (error: any) {
        console.error(error)
        toast.danger({
            title: t('common.error'),
            description: error.message || t('errors.AUTH_REGISTER_FAILED'),
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}

function goToLogin() {
    navigateTo(localePath('/login'))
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
