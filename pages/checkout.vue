<template>
    <div class="page-container">
        <CaomeiCard
            class="checkout-card"
            variant="elevated"
            padding="lg"
        >
            <h1 class="page-title">
                支持我们的工作
            </h1>

            <div
                v-if="plansLoading"
                class="plan-skeleton"
            >
                <CaomeiSkeleton
                    variant="rectangular"
                    height="168px"
                />
                <CaomeiSkeleton :lines="2" />
            </div>
            <CaomeiAlert
                v-else-if="plansError"
                tone="danger"
                variant="soft"
                :description="plansError"
                class="plans-error"
            />
            <div
                v-else
                class="plan-grid"
                role="radiogroup"
                aria-label="支持方案"
            >
                <CaomeiCard
                    v-for="plan in plans"
                    :key="plan.id"
                    as="div"
                    role="radio"
                    :aria-checked="selectedPlan?.id === plan.id"
                    tabindex="0"
                    class="plan-option"
                    :class="{'is-selected': selectedPlan?.id === plan.id}"
                    :variant="selectedPlan?.id === plan.id ? 'elevated' : 'outlined'"
                    padding="md"
                    @click="selectedPlan = plan"
                    @keydown.enter.prevent="selectedPlan = plan"
                    @keydown.space.prevent="selectedPlan = plan"
                >
                    <h2 class="plan-title">
                        {{ plan.title }}
                    </h2>
                    <div class="plan-price">
                        <span
                            v-if="plan.showAmount && plan.showAmount !== plan.amount"
                            class="plan-price-origin"
                        >
                            ¥{{ plan.showAmount }}
                        </span>
                        ¥{{ plan.amount }}
                    </div>
                    <div class="plan-month">
                        {{ plan.month }} 个月
                        <CaomeiTag
                            v-if="plan.discount && plan.showAmount !== plan.amount"
                            tone="success"
                            variant="solid"
                            size="sm"
                            rounded
                            class="plan-discount"
                        >
                            {{ plan.discount }}折
                        </CaomeiTag>
                    </div>
                    <p class="plan-description">
                        {{ plan.description }}
                    </p>
                </CaomeiCard>
            </div>

            <details class="payment-notes">
                <summary>支付说明</summary>
                <ol>
                    <li>选择您想要的支持方案</li>
                    <li>填写留言（可选）</li>
                    <li>点击支付按钮将跳转至爱发电付款页面</li>
                    <li>完成付款后将自动返回本站</li>
                </ol>
            </details>

            <CaomeiForm
                class="order-form"
                novalidate
                @submit="handleSubmit"
            >
                <CaomeiFormItem
                    label="留言"
                    name="remark"
                    :model-value="remark"
                >
                    <template #default="field">
                        <CaomeiTextarea
                            :id="field.id"
                            v-model="remark"
                            :name="field.name"
                            :rows="3"
                            maxlength="200"
                            placeholder="请输入留言（可选）"
                            :aria-labelledby="field['aria-labelledby']"
                            :aria-describedby="field['aria-describedby']"
                        />
                        <div class="remark-count">
                            {{ remark.length }}/200
                        </div>
                    </template>
                </CaomeiFormItem>

                <div class="amount-row">
                    <span>支付金额</span>
                    <strong class="amount-value">¥{{ selectedPlan?.amount || 0 }}</strong>
                </div>

                <CaomeiButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    block
                    :loading="loading"
                    :disabled="!selectedPlan"
                >
                    立即支持
                </CaomeiButton>
            </CaomeiForm>
        </CaomeiCard>
    </div>
</template>

<script setup lang="ts">
import { useToast as useCaomeiToast } from 'caomei-ui'
import type { Plan } from '@/types/plan'

const toast = useCaomeiToast()
const loading = ref(false)
const selectedPlan = ref<Plan | null>(null)
const remark = ref('')

const plans = ref<Plan[]>([])
const plansLoading = ref(true)
const plansError = ref('')

// 获取plans
const fetchPlans = async () => {
    plansLoading.value = true
    plansError.value = ''
    try {
        const { data, error: fetchError } = await useFetch('/api/plans', {
            query: {
                sort: 'amount',
                order: 'ASC',
            },
        })
        if (fetchError.value) {
            throw new Error(getErrorMessage(fetchError.value) || '获取支持方案失败')
        }
        // 兼容分页返回
        const items = data.value?.data.items || []
        plans.value = items.map((plan: any) => ({
            ...plan,
            amount: Number(plan.amount),
            showAmount: plan.showAmount ? Number(plan.showAmount) : undefined,
            discount: plan.showAmount
                ? (Number(plan.amount) / Number(plan.showAmount) * 10).toFixed(1)
                : undefined,
        }))
    } catch (e: any) {
        plansError.value = e.message || '获取支持方案失败'
    } finally {
        plansLoading.value = false
    }
}

onMounted(fetchPlans)

// 成功创建订单后跳转
const handleOrderCreated = (orderId: string, paymentUrl: string) => {
    // 存储订单信息到 localStorage，用于支付后查询
    localStorage.setItem('pendingOrderId', orderId)

    // 在新窗口打开支付链接
    window.open(paymentUrl, '_blank')

    // 跳转到订单详情页
    navigateTo(`/orders/${orderId}`)
}

// 提交订单
const handleSubmit = async () => {
    if (!selectedPlan.value) {
        toast.warning({
            title: '错误',
            description: '请选择支持方案',
            duration: 5000,
        })
        return
    }

    loading.value = true

    try {
        const { data, error } = await useFetch('/api/orders/create', {
            method: 'POST',
            body: {
                planId: selectedPlan.value.id,
                amount: selectedPlan.value.amount,
                month: selectedPlan.value.month,
                remark: remark.value,
                channel: selectedPlan.value.paymentChannel,
                channelPlanId: selectedPlan.value.channelPlanId,
                productType: selectedPlan.value.productType,
            },
        })

        if (data.value?.statusCode === 200 && data.value.data) {
            const { orderId, paymentUrl } = data.value.data
            handleOrderCreated(orderId, paymentUrl)
            return
        }
        throw new Error(getErrorMessage(error.value) || '创建订单失败')
    } catch (error: any) {
        toast.danger({
            title: '错误',
            description: error.message || '创建订单失败',
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}
</script>

<style lang="scss" scoped>
.page-container {
    width: 100%;
    max-width: 1000px;
    margin: 0 auto;
    padding: 24px;
    box-sizing: border-box;
}

.checkout-card {
    width: 100%;
}

.page-title {
    margin: 0 0 24px;
    text-align: center;
    font-size: 1.5rem;
    font-weight: 600;
    line-height: 1.4;
}

.plans-error {
    margin-bottom: 16px;
}

.plan-skeleton {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.plan-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 16px;
    margin-bottom: 20px;
}

.plan-option {
    display: block;
    width: 100%;
    height: 100%;
    color: inherit;
    text-align: left;
    cursor: pointer;
}

.plan-option:focus-visible {
    outline: 2px solid var(--caomei-color-primary);
    outline-offset: 2px;
}

.plan-option.is-selected {
    --caomei-card-bg: var(--caomei-color-primary);
    --caomei-card-border: var(--caomei-color-primary);

    color: var(--caomei-color-primary-foreground);
}

.plan-discount {
    margin-left: 8px;
}

.plan-title {
    margin: 0 0 8px;
    text-align: center;
    font-size: 1.125rem;
    font-weight: 600;
    line-height: 1.4;
}

.plan-price {
    margin-bottom: 8px;
    text-align: center;
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1.3;
}

.plan-price-origin {
    margin-right: 8px;
    color: var(--caomei-color-text-muted);
    font-size: 0.875rem;
    font-weight: 400;
    text-decoration: line-through;
}

.plan-option.is-selected .plan-price-origin {
    color: color-mix(in srgb, var(--caomei-color-primary-foreground) 75%, transparent);
}

.plan-month {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-size: 0.875rem;
}

.plan-description {
    margin: 8px 0 0;
    color: var(--caomei-color-text-muted);
    font-size: 0.75rem;
    line-height: 1.5;
    text-align: center;
}

.plan-option.is-selected .plan-description {
    color: color-mix(in srgb, var(--caomei-color-primary-foreground) 85%, transparent);
}

.payment-notes {
    margin-bottom: 20px;
    border: 1px solid var(--caomei-color-border);
    border-radius: 8px;
    background: var(--caomei-color-bg);
}

.payment-notes summary {
    padding: 12px 16px;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
}

.payment-notes ol {
    margin: 0;
    padding: 0 16px 16px 36px;
    font-size: 0.875rem;
    line-height: 1.8;
}

.order-form {
    --caomei-form-gap: 16px;
    --caomei-font-size-md: 16px;
    --caomei-form-item-label-font-size: 14px;
    --caomei-form-item-label-gap: 6px;
}

.remark-count {
    margin-top: 4px;
    color: var(--caomei-color-text-muted);
    font-size: 12px;
    text-align: right;
}

.amount-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 1rem;
}

.amount-value {
    font-size: 1.5rem;
    font-weight: 700;
}

@media (width <= 600px) {
    .page-container {
        padding: 16px;
    }

    .page-title {
        font-size: 1.25rem;
    }

    .plan-grid {
        grid-template-columns: 1fr;
    }
}
</style>
