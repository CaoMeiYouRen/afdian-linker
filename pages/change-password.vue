<template>
    <div class="change-password-page">
        <CaomeiCard
            class="change-password-card"
            variant="elevated"
            padding="none"
        >
            <div class="change-password-header">
                <span class="change-password-icon">
                    <KeyRound
                        :size="32"
                        aria-hidden="true"
                    />
                </span>
                <h1 class="change-password-title">
                    修改密码
                </h1>
            </div>

            <CaomeiDivider />

            <p class="change-password-hint">
                请填写当前密码和新密码，密码长度至少为8位。
                <br>
                密码建议包含大写字母、小写字母和数字。
                <br>
                <span class="change-password-warning">
                    注意：通过第三方注册的用户，请通过「忘记密码」页面重置初始密码。
                </span>
            </p>

            <CaomeiDivider />

            <CaomeiForm
                class="change-password-form"
                novalidate
                @submit="handleSubmit"
            >
                <div class="change-password-body">
                    <CaomeiFormItem
                        label="当前密码"
                        name="oldPassword"
                        :model-value="form.oldPassword"
                        :validate="validateOldPassword"
                        required
                    >
                        <template #default="field">
                            <CaomeiPassword
                                :id="field.id"
                                v-model="form.oldPassword"
                                :name="field.name"
                                autocomplete="current-password"
                                placeholder="请输入当前密码"
                                :invalid="field.invalid"
                                :required="field.required"
                                :aria-required="field['aria-required']"
                                :aria-labelledby="field['aria-labelledby']"
                                :aria-describedby="field['aria-describedby']"
                            />
                        </template>
                    </CaomeiFormItem>

                    <CaomeiFormItem
                        label="新密码"
                        name="newPassword"
                        :model-value="form.newPassword"
                        :validate="validateNewPassword"
                        required
                    >
                        <template #default="field">
                            <CaomeiPassword
                                :id="field.id"
                                v-model="form.newPassword"
                                :name="field.name"
                                autocomplete="new-password"
                                placeholder="请输入新密码"
                                :invalid="field.invalid"
                                :required="field.required"
                                :aria-required="field['aria-required']"
                                :aria-labelledby="field['aria-labelledby']"
                                :aria-describedby="field['aria-describedby']"
                            />
                        </template>
                    </CaomeiFormItem>

                    <CaomeiFormItem
                        label="确认新密码"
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
                                placeholder="请再次输入新密码"
                                :invalid="field.invalid"
                                :required="field.required"
                                :aria-required="field['aria-required']"
                                :aria-labelledby="field['aria-labelledby']"
                                :aria-describedby="field['aria-describedby']"
                            />
                        </template>
                    </CaomeiFormItem>
                </div>

                <div class="change-password-actions">
                    <CaomeiButton
                        type="submit"
                        variant="primary"
                        size="lg"
                        block
                        :loading="loading"
                        class="change-password-btn"
                    >
                        确认修改
                    </CaomeiButton>
                </div>

                <div class="change-password-footer">
                    <CaomeiTooltip
                        content="点击前往「忘记密码」页面重置初始密码"
                        :delay-duration="300"
                    >
                        <CaomeiTooltipTrigger
                            as-child
                            unstyled
                        >
                            <CaomeiButton
                                variant="ghost"
                                tone="neutral"
                                class="change-password-link"
                                @click="goToForgot"
                            >
                                忘记密码？
                            </CaomeiButton>
                        </CaomeiTooltipTrigger>
                        <CaomeiTooltipContent side="top">
                            点击前往「忘记密码」页面重置初始密码
                        </CaomeiTooltipContent>
                    </CaomeiTooltip>
                </div>
            </CaomeiForm>
        </CaomeiCard>
    </div>
</template>

<script setup lang="ts">
import { useToast as useCaomeiToast } from 'caomei-ui'
import { KeyRound } from '@lucide/vue'

const form = reactive({
    oldPassword: '',
    newPassword: '',
    confirmPassword: '',
})

const loading = ref(false)
const toast = useCaomeiToast()

function validateOldPassword(value: unknown) {
    return value ? '' : '当前密码不能为空'
}

function validateNewPassword(value: unknown) {
    const password = typeof value === 'string' ? value : ''
    if (!password) {
        return '新密码不能为空'
    }
    return password.length >= 8 ? '' : '密码长度至少为8位'
}

function validateConfirmPassword(value: unknown) {
    const confirmPassword = typeof value === 'string' ? value : ''
    if (!confirmPassword) {
        return '请确认新密码'
    }
    return confirmPassword === form.newPassword ? '' : '两次输入的密码不一致'
}

async function handleSubmit() {
    if (form.newPassword !== form.confirmPassword) {
        toast.warning({
            title: '警告',
            description: '两次输入的密码不一致',
            duration: 5000,
        })
        return
    }

    loading.value = true
    try {
        const { data, error } = await useFetch('/api/auth/change-password', {
            method: 'POST',
            body: {
                oldPassword: form.oldPassword,
                newPassword: form.newPassword,
            },
        })
        if (data.value?.statusCode === 200) {
            toast.success({
                title: '成功',
                description: '密码修改成功',
                duration: 3000,
            })
            navigateTo('/')
            return
        }
        throw new Error(getErrorMessage(error.value) || '修改密码失败')
    } catch (error: any) {
        toast.danger({
            title: '错误',
            description: error.message || '修改密码失败',
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}

function goToForgot() {
    navigateTo('/forgot-password')
}
</script>

<style lang="scss" scoped>
.change-password-page {
    width: 100%;
    display: flex;
    justify-content: center;
    padding: 48px 16px;
    box-sizing: border-box;
}

.change-password-card {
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

.change-password-header {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 24px;
    color: var(--caomei-color-text);
}

.change-password-icon {
    display: inline-flex;
    flex-shrink: 0;
    color: var(--caomei-color-primary);
}

.change-password-title {
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    line-height: 1.25;
}

.change-password-hint {
    margin: 0;
    padding: 16px 24px;
    color: var(--caomei-color-text);
    font-size: 14px;
    line-height: 1.7;
    text-align: center;
}

.change-password-warning {
    color: var(--caomei-color-danger-text);
}

.change-password-form {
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

.change-password-body {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 24px 24px 0;
}

.change-password-actions {
    padding: 16px 24px 0;
}

.change-password-footer {
    display: flex;
    justify-content: center;
    padding: 12px 24px 24px;
}

.change-password-btn {
    --caomei-button-height: 52px;
    --caomei-button-radius: 8px;
    --caomei-button-font-size: 16px;
    --caomei-button-padding-x: 16px;

    font-weight: 500;
    letter-spacing: 2px;
}

.change-password-link {
    --caomei-button-height: 36px;
    --caomei-button-padding-x: 12px;
    --caomei-button-text: var(--caomei-color-primary-text);
}

@media (width <= 600px) {
    .change-password-page {
        padding: 16px 8px;
    }

    .change-password-card {
        --caomei-card-radius: 0;
        --caomei-card-shadow: none;

        max-width: 100vw;
        min-width: 0;
    }

    .change-password-header {
        padding: 16px 12px;
    }

    .change-password-hint {
        padding: 12px;
    }

    .change-password-body {
        padding: 16px 12px 0;
    }

    .change-password-actions {
        padding: 16px 12px 0;
    }

    .change-password-footer {
        padding: 8px 12px 16px;
    }

    .change-password-btn {
        --caomei-button-height: 44px;
    }
}
</style>
