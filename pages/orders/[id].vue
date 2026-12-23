<template>
    <div class="page-container">
        <CaomeiCard
            v-if="order"
            class="detail-card"
            variant="elevated"
            padding="lg"
        >
            <h1 class="card-title">
                {{ t('orderDetail.title') }}
            </h1>
            <dl class="details">
                <dt>{{ t('orderDetail.orderNo') }}</dt>
                <dd>{{ order.id }}</dd>

                <dt>{{ t('orderDetail.planName') }}</dt>
                <dd>{{ order.plan?.title }}</dd>

                <dt>{{ t('orderDetail.description') }}</dt>
                <dd>{{ order.plan?.description }}</dd>

                <dt>{{ t('orderDetail.channel') }}</dt>
                <dd>{{ formatChannel(order.paymentChannel) }}</dd>

                <dt>{{ t('orderDetail.amount') }}</dt>
                <dd>{{ formatCurrency(order.amount, order.currency) }}</dd>

                <dt>{{ t('orderDetail.payStatus') }}</dt>
                <dd>
                    <CaomeiTag
                        :tone="toCaomeiTone(getStatusColor(order.status))"
                        variant="solid"
                        size="sm"
                    >
                        {{ formatStatus(order.status) }}
                    </CaomeiTag>
                </dd>

                <dt>{{ t('orderDetail.createdAt') }}</dt>
                <dd>{{ formatDate(order.createdAt) }}</dd>

                <dt>{{ t('orderDetail.updatedAt') }}</dt>
                <dd>{{ formatDate(order.updatedAt) }}</dd>
            </dl>

            <CaomeiButton
                variant="secondary"
                tone="primary"
                block
                :loading="refreshing"
                class="refresh-btn"
                @click="handleRefresh"
            >
                {{ t('orderDetail.refresh') }}
            </CaomeiButton>
        </CaomeiCard>

        <CaomeiAlert
            v-else-if="error"
            tone="danger"
            variant="soft"
            :description="error"
        />

        <div
            v-else
            class="detail-loading"
        >
            <CaomeiProgressSpinner
                size="lg"
                :stroke-width="7"
                class="detail-spinner"
            />
        </div>
    </div>
</template>

<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core'
import type { Order, OrderStatus } from '@/types/order'
import { getStatusColor } from '@/types/order'
import { toCaomeiTone } from '@/utils/ui-tone'
import type { ApiResponse } from '@/server/types/api'

const route = useRoute()
const { t } = useI18n()
const { formatDate, formatCurrency, formatChannel, formatStatus } = useAppFormat()
usePageSeo('orderDetail')
const refreshing = ref(false)
const error = ref('')

// 订单数据
const { data: order, refresh } = await useAsyncData<Order>(
    'order',
    async () => {
        try {
            refreshing.value = true
            const response = await $fetch<ApiResponse<{ order: Order }>>(`/api/orders/${route.params.id}`)
            return response.data?.order || {} as any
        } catch (err: any) {
            error.value = err.message || t('orderDetail.fetchFailed')
            throw err
        } finally {
            refreshing.value = false
        }
    },
)

const pollCount = ref(0)
const MAX_POLL_COUNT = 60 // 最多轮询 60 次

// 自动轮询更新状态
const { pause, resume } = useIntervalFn(async () => {
    // if (!order.value) {
    //     return
    // }

    // if (pollCount.value >= MAX_POLL_COUNT) {
    //     error.value = '订单状态查询超时，请刷新页面重试'
    //     pause()
    //     return
    // }

    // refreshing.value = true
    // try {
    //     await refresh()
    //     pollCount.value++
    // } catch (err: any) {
    //     error.value = err.message || '刷新订单状态失败'
    //     pause()
    // } finally {
    //     refreshing.value = false
    // }
}, 8000)

// 组件挂载时开始轮询
onMounted(() => {
    refresh()
    // if (order.value && ['PAID', 'FAILED', 'EXPIRED'].includes(order.value.status)) {
    //     pause()
    // } else {
    //     resume()
    // }
})

// 组件卸载时停止轮询
onUnmounted(() => {
    pause()
})

// 订单完成后停止轮询
watch(() => order.value?.status, (newStatus: OrderStatus | undefined) => {
    if (newStatus && ['PAID', 'FAILED', 'EXPIRED'].includes(newStatus)) {
        pause()
    } else {
        resume()
    }
})

// 手动刷新时重置计数器
const handleRefresh = async () => {
    pollCount.value = 0
    await refresh()
}
</script>

<style lang="scss" scoped>
.page-container {
    width: 100%;
    max-width: 760px;
    margin: 0 auto;
    padding: 24px;
    box-sizing: border-box;
}

.detail-card {
    width: 100%;
}

.card-title {
    margin: 0 0 20px;
    font-size: 1.375rem;
    font-weight: 600;
    line-height: 1.4;
}

.details {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 12px 24px;
    align-items: center;
    margin: 0 0 24px;
}

.details dt {
    color: var(--caomei-color-text-muted);
    font-weight: 500;
}

.details dd {
    margin: 0;
    word-break: break-all;
}

.refresh-btn {
    --caomei-button-height: 44px;
}

.detail-loading {
    display: flex;
    justify-content: center;
    padding: 40px 0;
}

.detail-spinner {
    --caomei-progress-spinner-size: 64px;
    --caomei-progress-spinner-stroke: 7px;
}

@media (width <= 600px) {
    .page-container {
        padding: 12px;
    }

    .details {
        grid-template-columns: 1fr;
        gap: 8px 0;
        align-items: start;
    }

    .details dt {
        margin-top: 8px;
        font-size: 15px;
    }

    .details dd {
        font-size: 15px;
        margin-bottom: 8px;
    }
}
</style>
