<template>
    <AuthPageCard :title="t('auth.reset.title')">
        <template #icon>
            <KeyRound
                :size="32"
                aria-hidden="true"
            />
        </template>

        <CaomeiForm
            class="reset-form"
            novalidate
            @submit="handleSubmit"
        >
            <div class="reset-body">
                <CaomeiFormItem
                    :label="t('auth.reset.newPassword')"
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
                            :placeholder="t('auth.reset.newPasswordPlaceholder')"
                            :invalid="field.invalid"
                            :required="field.required"
                            :aria-required="field['aria-required']"
                            :aria-labelledby="field['aria-labelledby']"
                            :aria-describedby="field['aria-describedby']"
                        />
                    </template>
                </CaomeiFormItem>

                <CaomeiFormItem
                    :label="t('auth.reset.confirmPassword')"
                    name="confirm"
                    :model-value="form.confirm"
                    :validate="validateConfirm"
                    required
                >
                    <template #default="field">
                        <CaomeiPassword
                            :id="field.id"
                            v-model="form.confirm"
                            :name="field.name"
                            autocomplete="new-password"
                            :placeholder="t('auth.reset.confirmPasswordPlaceholder')"
                            :invalid="field.invalid"
                            :required="field.required"
                            :aria-required="field['aria-required']"
                            :aria-labelledby="field['aria-labelledby']"
                            :aria-describedby="field['aria-describedby']"
                        />
                    </template>
                </CaomeiFormItem>
            </div>

            <div class="reset-actions">
                <CaomeiButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    block
                    :loading="loading"
                    class="reset-btn"
                >
                    {{ t('auth.reset.submit') }}
                </CaomeiButton>
            </div>

            <div class="reset-footer">
                <CaomeiButton
                    variant="ghost"
                    tone="primary"
                    class="reset-link"
                    @click="goToLogin"
                >
                    {{ t('auth.reset.backLogin') }}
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
import { KeyRound } from '@lucide/vue'

const route = useRoute()
const toast = useCaomeiToast()
const { t } = useI18n()
usePageSeo('resetPassword')
const localePath = useLocalePath()
const loading = ref(false)
const form = reactive({ password: '', confirm: '' })

function validatePassword(value: unknown) {
    const password = typeof value === 'string' ? value : ''
    if (!password) {
        return t('validation.newPasswordRequired')
    }
    return password.length >= 8 ? '' : t('validation.passwordTooShort', { count: 8 })
}

function validateConfirm(value: unknown) {
    const confirm = typeof value === 'string' ? value : ''
    if (!confirm) {
        return t('validation.confirmNewPasswordRequired')
    }
    return confirm === form.password ? '' : t('validation.passwordMismatch')
}

function goToLogin() {
    navigateTo(localePath('/login'))
}

async function handleSubmit() {
    if (form.password !== form.confirm) {
        toast.warning({
            title: t('common.warning'),
            description: t('validation.passwordMismatch'),
            duration: 5000,
        })
        return
    }
    loading.value = true
    try {
        const { data, error } = await useFetch('/api/auth/reset-password', {
            method: 'POST',
            body: { token: route.query.token, password: form.password },
        })
        if (data.value?.statusCode === 200) {
            toast.success({
                title: t('common.success'),
                description: t('errors.AUTH_RESET_SUCCESS'),
                duration: 3000,
            })
            navigateTo(localePath('/login'))
            return
        }
        throw new Error(getErrorMessage(error.value) || t('errors.AUTH_RESET_LINK_INVALID'))
    } catch (e: any) {
        toast.danger({
            title: t('common.error'),
            description: e.message || t('errors.AUTH_RESET_LINK_INVALID'),
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}
</script>

<style lang="scss" scoped>
.reset-form {
    --caomei-form-gap: 0;
    --caomei-font-size-md: 16px;
    --caomei-control-height-md: var(--app-auth-control-height);
    --caomei-input-radius: 8px;
    --caomei-form-item-label-font-size: 14px;
    --caomei-form-item-label-line-height: 1.4;
    --caomei-form-item-label-gap: 6px;
    --caomei-form-item-message-font-size: 12px;
    --caomei-form-item-message-line-height: 1.4;
    --caomei-form-item-message-gap: 4px;
}

.reset-body {
    display: flex;
    flex-direction: column;
    gap: var(--app-auth-body-gap);
    padding: var(--app-auth-body-padding);
}

.reset-actions {
    padding: var(--app-auth-actions-padding);
}

.reset-footer {
    display: flex;
    justify-content: center;
    padding: var(--app-auth-footer-padding);
}

.reset-btn {
    --caomei-button-height: var(--app-auth-button-height);
    --caomei-button-radius: 8px;
    --caomei-button-font-size: 16px;
    --caomei-button-padding-x: 16px;

    font-weight: 500;
    letter-spacing: 2px;
}

.reset-link {
    --caomei-button-height: 36px;
    --caomei-button-padding-x: 12px;
}
</style>
