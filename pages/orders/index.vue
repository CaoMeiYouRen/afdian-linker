<template>
    <div class="page-container">
        <CaomeiCard
            class="orders-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h1 class="card-title">
                    我的订单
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
                            {{ getStatusText(row.status) }}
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
                                    label="查看订单详情"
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
                                查看订单详情
                            </CaomeiTooltipContent>
                        </CaomeiTooltip>
                    </template>
                </CaomeiDataTable>
            </div>
        </CaomeiCard>

        <CaomeiDialog
            v-model:open="orderDetailDialog"
            title="订单详情"
            size="md"
        >
            <dl
                v-if="selectedOrder"
                class="order-details"
            >
                <dt>订单号</dt>
                <dd>{{ selectedOrder.id }}</dd>
                <dt>商品名称</dt>
                <dd>{{ selectedOrder.plan?.title }}</dd>
                <dt>支付渠道</dt>
                <dd>{{ formatChannel(selectedOrder.paymentChannel) }}</dd>
                <dt>金额</dt>
                <dd>{{ formatCurrency(selectedOrder.amount, selectedOrder.currency) }}</dd>
                <dt>状态</dt>
                <dd>
                    <CaomeiTag
                        :tone="toCaomeiTone(getStatusColor(selectedOrder.status))"
                        variant="solid"
                        size="sm"
                    >
                        {{ getStatusText(selectedOrder.status) }}
                    </CaomeiTag>
                </dd>
                <dt>创建时间</dt>
                <dd>{{ formatDate(selectedOrder.createdAt) }}</dd>
                <dt>更新时间</dt>
                <dd>{{ formatDate(selectedOrder.updatedAt) }}</dd>
            </dl>
            <template #footer>
                <CaomeiButton
                    variant="ghost"
                    @click="orderDetailDialog = false"
                >
                    关闭
                </CaomeiButton>
                <CaomeiButton
                    variant="primary"
                    @click="handleOrderClick(selectedOrder?.id || '')"
                >
                    查看订单
                </CaomeiButton>
            </template>
        </CaomeiDialog>
    </div>
</template>

<script setup lang="ts">
import type { DataTableColumn, DataTablePageEvent, DataTableSortEvent } from 'caomei-ui'
import { useToast as useCaomeiToast } from 'caomei-ui'
import { Eye } from '@lucide/vue'
import { type Order, getStatusText, getStatusColor } from '@/types/order'
import { formatDate, formatCurrency, formatChannel } from '@/utils/format'
import type { Pagination } from '@/types/pagination'
import { getChannelColor } from '@/utils/color'
import { shortText } from '@/utils/short-text'
import { toCaomeiTone } from '@/utils/ui-tone'

const toast = useCaomeiToast()
const loading = ref(false)
const orders = ref<Order[]>([])
const pagination = ref<Pagination>({
    currentPage: 1,
    perPage: 20,
    totalPages: 0,
    totalItems: 0,
})

const columns: DataTableColumn<Order>[] = [
    { key: 'id', header: '订单号', width: '200px' },
    { key: 'plan', header: '商品名称', width: '160px' },
    { key: 'paymentChannel', header: '支付渠道', width: '150px' },
    { key: 'amount', header: '金额', width: '120px' },
    { key: 'status', header: '状态', width: '100px' },
    { key: 'createdAt', header: '创建时间', width: '180px', sortable: true },
    { key: 'updatedAt', header: '更新时间', width: '180px', sortable: true },
    { key: 'actions', header: '操作', width: '80px', sortable: false },
]

const sortState = ref<{ sort?: string, order?: string }>({})

const handleOrderClick = (orderId: string) => {
    navigateTo(`/orders/${orderId}`)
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
        throw new Error(getErrorMessage(error.value) || '获取订单列表失败')
    } catch (error: any) {
        console.error('获取订单列表失败:', error)
        toast.danger({
            title: '错误',
            description: error.message || '获取订单列表失败',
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
