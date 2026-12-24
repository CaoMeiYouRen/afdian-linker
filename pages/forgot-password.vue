<template>
    <AuthPageCard :title="t('auth.forgot.title')">
        <template #icon>
            <KeyRound
                :size="32"
                aria-hidden="true"
            />
        </template>

        <CaomeiForm
            class="forgot-form"
            novalidate
            @submit="handleSubmit"
        >
            <div class="forgot-body">
                <CaomeiFormItem
                    :label="t('auth.forgot.email')"
                    name="email"
                    :model-value="email"
                    :validate="validateEmail"
                    required
                >
                    <template #default="field">
                        <CaomeiInput
                            :id="field.id"
                            v-model="email"
                            :name="field.name"
                            type="email"
                            autocomplete="email"
                            :placeholder="t('auth.forgot.emailPlaceholder')"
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
            </div>

            <div class="forgot-actions">
                <CaomeiButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    block
                    :loading="loading"
                    class="forgot-btn"
                >
                    {{ t('auth.forgot.submit') }}
                </CaomeiButton>
            </div>

            <div class="forgot-footer">
                <CaomeiButton
                    variant="ghost"
                    tone="primary"
                    class="forgot-link"
                    @click="goToLogin"
                >
                    {{ t('auth.forgot.backLogin') }}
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
import { KeyRound, Mail } from '@lucide/vue'

const email = ref('')
const loading = ref(false)
const toast = useCaomeiToast()
const { t } = useI18n()
usePageSeo('forgotPassword')
const localePath = useLocalePath()

function validateEmail(value: unknown) {
    return value ? '' : t('auth.forgot.emailRequired')
}

function goToLogin() {
    navigateTo(localePath('/login'))
}

async function handleSubmit() {
    loading.value = true
    try {
        if (!email.value) {
            toast.danger({
                title: t('common.error'),
                description: t('auth.forgot.emailRequired'),
                duration: 5000,
            })
            return
        }
        const { data, error } = await useFetch('/api/auth/forgot-password', {
            method: 'POST',
            body: { email: email.value },
        })
        if (data.value?.statusCode === 200) {
            toast.success({
                title: t('common.tip'),
                description: data.value?.message || t('errors.AUTH_FORGOT_UNIFORM'),
                duration: 5000,
            })
            return
        }
        throw new Error(getErrorMessage(error.value) || t('errors.AUTH_SEND_RESET_FAILED'))
    } catch (error: any) {
        console.error(error)
        toast.danger({
            title: t('common.error'),
            description: error.message || t('errors.AUTH_SEND_RESET_FAILED'),
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}
</script>

<style lang="scss" scoped>
.forgot-form {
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

.forgot-body {
    padding: 0 24px;
}

.forgot-actions {
    padding: 16px 24px 0;
}

.forgot-footer {
    display: flex;
    justify-content: center;
    padding: 12px 24px 24px;
}

.forgot-btn {
    --caomei-button-height: 52px;
    --caomei-button-radius: 8px;
    --caomei-button-font-size: 16px;
    --caomei-button-padding-x: 16px;

    font-weight: 500;
    letter-spacing: 2px;
}

.forgot-link {
    --caomei-button-height: 36px;
    --caomei-button-padding-x: 12px;
}

@media (width <= 600px) {
    .forgot-body {
        padding: 0 12px;
    }

    .forgot-actions {
        padding: 16px 12px 0;
    }

    .forgot-footer {
        padding: 8px 12px 16px;
    }

    .forgot-btn {
        --caomei-button-height: 44px;
    }
}
</style>
