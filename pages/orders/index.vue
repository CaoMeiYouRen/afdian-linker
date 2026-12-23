<template>
    <div class="page-container">
        <CaomeiCard
            class="orders-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h1 class="card-title">
                    {{ t('orders.title') }}
                </h1>
            </div>
            <div class="card-body">
                <CaomeiDataTable
                    :data="orders"
                    :columns="columns"
                    row-key="id"
                    :loading="loading"
                    lazy
                    paginator
                    manual-sorting
                    :rows="pagination.perPage"
                    :total-records="pagination.totalItems"
                    :page="pagination.currentPage"
                    @page="handlePageChange"
                    @sort="handleSortChange"
                >
                    <template #cell-id="{row}">
                        <CaomeiTooltip>
                            <CaomeiTooltipTrigger
                                as-child
                                unstyled
                            >
                                <span>{{ shortText(row.id) }}</span>
                            </CaomeiTooltipTrigger>
                            <CaomeiTooltipContent side="top">
                                {{ row.id }}
                            </CaomeiTooltipContent>
                        </CaomeiTooltip>
                    </template>
                    <template #cell-plan="{row}">
                        {{ row.plan?.title }}
                    </template>
                    <template #cell-paymentChannel="{row}">
                        <span
                            class="channel-tag"
                            :style="{backgroundColor: getChannelColor(row.paymentChannel)}"
                        >
                            {{ formatChannel(row.paymentChannel) }}
                        </span>
                    </template>
                    <template #cell-amount="{row}">
                        {{ formatCurrency(row.amount, row.currency) }}
                    </template>
                    <template #cell-status="{row}">
                        <CaomeiTag
                            :tone="toCaomeiTone(getStatusColor(row.status))"
                            variant="solid"
                            size="sm"
                        >
                            {{ formatStatus(row.status) }}
                        </CaomeiTag>
                    </template>
                    <template #cell-createdAt="{row}">
                        {{ formatDate(row.createdAt) }}
                    </template>
                    <template #cell-updatedAt="{row}">
                        {{ formatDate(row.updatedAt) }}
                    </template>
                    <template #cell-actions="{row}">
                        <CaomeiTooltip>
                            <CaomeiTooltipTrigger
                                as-child
                                unstyled
                            >
                                <CaomeiButton
                                    icon-only
                                    variant="ghost"
                                    tone="primary"
                                    :label="t('orders.viewDetails')"
                                    class="order-action-btn"
                                    @click="handleOrderDetailClick(row)"
                                >
                                    <template #icon>
                                        <Eye
                                            :size="18"
                                            aria-hidden="true"
                                        />
                                    </template>
                                </CaomeiButton>
                            </CaomeiTooltipTrigger>
                            <CaomeiTooltipContent side="top">
                                {{ t('orders.viewDetails') }}
                            </CaomeiTooltipContent>
                        </CaomeiTooltip>
                    </template>
                </CaomeiDataTable>
            </div>
        </CaomeiCard>

        <CaomeiDialog
            v-model:open="orderDetailDialog"
            :title="t('orders.dialogTitle')"
            size="md"
        >
            <dl
                v-if="selectedOrder"
                class="order-details"
            >
                <dt>{{ t('orders.orderNo') }}</dt>
                <dd>{{ selectedOrder.id }}</dd>
                <dt>{{ t('orders.planName') }}</dt>
                <dd>{{ selectedOrder.plan?.title }}</dd>
                <dt>{{ t('orders.channel') }}</dt>
                <dd>{{ formatChannel(selectedOrder.paymentChannel) }}</dd>
                <dt>{{ t('orders.amount') }}</dt>
                <dd>{{ formatCurrency(selectedOrder.amount, selectedOrder.currency) }}</dd>
                <dt>{{ t('orders.status') }}</dt>
                <dd>
                    <CaomeiTag
                        :tone="toCaomeiTone(getStatusColor(selectedOrder.status))"
                        variant="solid"
                        size="sm"
                    >
                        {{ formatStatus(selectedOrder.status) }}
                    </CaomeiTag>
                </dd>
                <dt>{{ t('orders.createdAt') }}</dt>
                <dd>{{ formatDate(selectedOrder.createdAt) }}</dd>
                <dt>{{ t('orders.updatedAt') }}</dt>
                <dd>{{ formatDate(selectedOrder.updatedAt) }}</dd>
            </dl>
            <template #footer>
                <CaomeiButton
                    variant="ghost"
                    @click="orderDetailDialog = false"
                >
                    {{ t('orders.close') }}
                </CaomeiButton>
                <CaomeiButton
                    variant="primary"
                    @click="handleOrderClick(selectedOrder?.id || '')"
                >
                    {{ t('orders.viewOrder') }}
                </CaomeiButton>
            </template>
        </CaomeiDialog>
    </div>
</template>

<script setup lang="ts">
import type { DataTableColumn, DataTablePageEvent, DataTableSortEvent } from 'caomei-ui'
import { useToast as useCaomeiToast } from 'caomei-ui'
import { Eye } from '@lucide/vue'
import { type Order, getStatusColor } from '@/types/order'
import type { Pagination } from '@/types/pagination'
import { getChannelColor } from '@/utils/color'
import { shortText } from '@/utils/short-text'
import { toCaomeiTone } from '@/utils/ui-tone'

const toast = useCaomeiToast()
const { t } = useI18n()
const localePath = useLocalePath()
const { formatDate, formatCurrency, formatChannel, formatStatus } = useAppFormat()
usePageSeo('orders')
const loading = ref(false)
const orders = ref<Order[]>([])
const pagination = ref<Pagination>({
    currentPage: 1,
    perPage: 20,
    totalPages: 0,
    totalItems: 0,
})

const columns: DataTableColumn<Order>[] = [
    { key: 'id', header: t('orders.orderNo'), width: '200px' },
    { key: 'plan', header: t('orders.planName'), width: '160px' },
    { key: 'paymentChannel', header: t('orders.channel'), width: '150px' },
    { key: 'amount', header: t('orders.amount'), width: '120px' },
    { key: 'status', header: t('orders.status'), width: '100px' },
    { key: 'createdAt', header: t('orders.createdAt'), width: '180px', sortable: true },
    { key: 'updatedAt', header: t('orders.updatedAt'), width: '180px', sortable: true },
    { key: 'actions', header: t('orders.actions'), width: '80px', sortable: false },
]

const sortState = ref<{ sort?: string, order?: string }>({})

const handleOrderClick = (orderId: string) => {
    navigateTo(localePath(`/orders/${orderId}`))
}

// 获取订单列表
const fetchOrders = async (params = {}) => {
    loading.value = true
    try {
        const { data, error } = await useFetch('/api/orders', {
            query: {
                page: pagination.value.currentPage,
                perPage: pagination.value.perPage,
                ...params,
            },
        })

        if (data.value?.statusCode === 200 && data.value.data) {
            orders.value = data.value.data.items
            pagination.value = data.value.data.pagination
            return
        }
        throw new Error(getErrorMessage(error.value) || t('orders.fetchFailed'))
    } catch (error: any) {
        console.error('获取订单列表失败:', error)
        toast.danger({
            title: t('common.error'),
            description: error.message || t('orders.fetchFailed'),
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}

const handlePageChange = (event: DataTablePageEvent) => {
    pagination.value.currentPage = event.page
    pagination.value.perPage = event.rows
    fetchOrders({ ...sortState.value })
}

const handleSortChange = (event: DataTableSortEvent) => {
    sortState.value = event.sortField && event.sortOrder
        ? { sort: event.sortField, order: event.sortOrder.toUpperCase() }
        : {}
    pagination.value.currentPage = 1
    fetchOrders({ ...sortState.value })
}

// 页面加载时获取订单列表
onMounted(() => {
    fetchOrders()
})

const orderDetailDialog = ref(false)
const selectedOrder = ref<Order | null>(null)

const handleOrderDetailClick = (order: Order) => {
    selectedOrder.value = order
    orderDetailDialog.value = true
}
</script>

<style lang="scss" scoped>
.page-container {
    width: 100%;
    max-width: 1200px;
    margin: 0 auto;
    padding: 24px;
    box-sizing: border-box;
}

.orders-card {
    width: 100%;
}

.card-header {
    padding: 20px 24px 0;
}

.card-title {
    margin: 0;
    font-size: 1.375rem;
    font-weight: 600;
    line-height: 1.4;
}

.card-body {
    padding: 16px 24px 24px;
}

.channel-tag {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 4px;
    color: var(--caomei-color-on-solid);
    font-size: 12px;
    line-height: 1.5;
}

.order-details {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 10px 16px;
    align-items: center;
    margin: 0;
}

.order-details dt {
    color: var(--caomei-color-text-muted);
    font-weight: 500;
}

.order-details dd {
    margin: 0;
    word-break: break-all;
}

.order-action-btn {
    --caomei-button-height: 32px;
}

@media (width <= 600px) {
    .page-container {
        padding: 12px;
    }

    .card-header {
        padding: 16px 12px 0;
    }

    .card-body {
        padding: 12px;
    }

    .order-details {
        grid-template-columns: 1fr;
        gap: 6px;
        align-items: start;
    }

    .order-details dt {
        margin-top: 8px;
    }
}
</style>
