<template>
    <AuthPageCard title="重置密码">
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
                    label="新密码"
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

            <div class="reset-actions">
                <CaomeiButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    block
                    :loading="loading"
                    class="reset-btn"
                >
                    确认重置
                </CaomeiButton>
            </div>

            <div class="reset-footer">
                <CaomeiButton
                    variant="ghost"
                    tone="primary"
                    class="reset-link"
                    @click="goToLogin"
                >
                    返回登录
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
const loading = ref(false)
const form = reactive({ password: '', confirm: '' })

function validatePassword(value: unknown) {
    const password = typeof value === 'string' ? value : ''
    if (!password) {
        return '新密码不能为空'
    }
    return password.length >= 6 ? '' : '密码长度至少为6位'
}

function validateConfirm(value: unknown) {
    const confirm = typeof value === 'string' ? value : ''
    if (!confirm) {
        return '请确认新密码'
    }
    return confirm === form.password ? '' : '两次输入的密码不一致'
}

function goToLogin() {
    navigateTo('/login')
}

async function handleSubmit() {
    if (form.password !== form.confirm) {
        toast.warning({
            title: '警告',
            description: '两次输入的密码不一致',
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
                title: '成功',
                description: '密码重置成功',
                duration: 3000,
            })
            navigateTo('/login')
            return
        }
        throw new Error(getErrorMessage(error.value) || '重置失败')
    } catch (e: any) {
        toast.danger({
            title: '错误',
            description: e.message || '重置失败',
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
    --caomei-control-height-md: 48px;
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
    gap: 16px;
    padding: 0 24px;
}

.reset-actions {
    padding: 16px 24px 0;
}

.reset-footer {
    display: flex;
    justify-content: center;
    padding: 12px 24px 24px;
}

.reset-btn {
    --caomei-button-height: 52px;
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

@media (width <= 600px) {
    .reset-body {
        padding: 0 12px;
    }

    .reset-actions {
        padding: 16px 12px 0;
    }

    .reset-footer {
        padding: 8px 12px 16px;
    }

    .reset-btn {
        --caomei-button-height: 44px;
    }
}
</style>
