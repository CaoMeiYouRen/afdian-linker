<template>
    <div class="admin-page">
        <CaomeiCard
            class="admin-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h1 class="card-title">
                    管理后台
                </h1>
            </div>
            <div class="actions-body card-body">
                <p class="welcome-text">
                    欢迎 <b>{{ userStore.userInfo?.nickname || '用户' }}</b> 使用爱发电订单管理系统
                </p>
                <div class="button-group">
                    <CaomeiButton
                        variant="primary"
                        :loading="syncLoading"
                        @click="handleSync"
                    >
                        <template #icon>
                            <CloudDownload
                                :size="18"
                                aria-hidden="true"
                            />
                        </template>
                        同步爱发电订单
                    </CaomeiButton>
                    <CaomeiButton
                        variant="primary"
                        tone="danger"
                        :loading="expireLoading"
                        @click="handleExpire"
                    >
                        <template #icon>
                            <TimerOff
                                :size="18"
                                aria-hidden="true"
                            />
                        </template>
                        处理超时订单
                    </CaomeiButton>
                    <CaomeiButton
                        variant="secondary"
                        tone="neutral"
                        :loading="loading"
                        @click="fetchOrders()"
                    >
                        <template #icon>
                            <RefreshCw
                                :size="18"
                                aria-hidden="true"
                            />
                        </template>
                        刷新列表
                    </CaomeiButton>
                </div>
            </div>
        </CaomeiCard>

        <CaomeiCard
            class="admin-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h2 class="card-title">
                    最近订单
                </h2>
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
                    <template #cell-customOrderId="{row}">
                        <CaomeiTooltip v-if="row.customOrderId">
                            <CaomeiTooltipTrigger
                                as-child
                                unstyled
                            >
                                <span>{{ shortText(row.customOrderId) }}</span>
                            </CaomeiTooltipTrigger>
                            <CaomeiTooltipContent side="top">
                                {{ row.customOrderId }}
                            </CaomeiTooltipContent>
                        </CaomeiTooltip>
                    </template>
                    <template #cell-channelOrderId="{row}">
                        <CaomeiTooltip v-if="row.channelOrderId">
                            <CaomeiTooltipTrigger
                                as-child
                                unstyled
                            >
                                <span>{{ shortText(row.channelOrderId) }}</span>
                            </CaomeiTooltipTrigger>
                            <CaomeiTooltipContent side="top">
                                {{ row.channelOrderId }}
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
                    <template #cell-user="{row}">
                        <span v-if="row.user">
                            {{ row.user.nickname || row.user.email || row.user.id }}
                        </span>
                        <span v-else>-</span>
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
                                    class="table-action-btn"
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
                <dt>自定义订单号</dt>
                <dd>{{ selectedOrder.customOrderId }}</dd>
                <dt>渠道订单号</dt>
                <dd>{{ selectedOrder.channelOrderId }}</dd>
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
                <dt>所属用户</dt>
                <dd>{{ (selectedOrder?.user?.nickname || selectedOrder?.user?.username || selectedOrder?.user?.id) || '-' }}</dd>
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
// 添加中间件配置
definePageMeta({
//   middleware: ['admin'],
})

import type { DataTableColumn, DataTablePageEvent, DataTableSortEvent } from 'caomei-ui'
import { useToast as useCaomeiToast } from 'caomei-ui'
import { CloudDownload, Eye, RefreshCw, TimerOff } from '@lucide/vue'
import { useUserStore } from '@/stores/user'
import { type Order, getStatusText, getStatusColor } from '@/types/order'
import { formatDate, formatCurrency, formatChannel } from '@/utils/format'
import type { Pagination } from '@/types/pagination'
import { getChannelColor } from '@/utils/color'
import { shortText } from '@/utils/short-text'
import { toCaomeiTone } from '@/utils/ui-tone'

const toast = useCaomeiToast()
const userStore = useUserStore()
const loading = ref(false)
const orders = ref<Order[]>([])
const pagination = ref<Pagination>({
    currentPage: 1,
    perPage: 20,
    totalPages: 0,
    totalItems: 0,
})

const syncLoading = ref(false)
const expireLoading = ref(false)

const columns: DataTableColumn<Order>[] = [
    { key: 'id', header: '订单号', width: '200px' },
    { key: 'plan', header: '商品名称', width: '160px' },
    { key: 'customOrderId', header: '自定义订单号', width: '200px' },
    { key: 'channelOrderId', header: '渠道订单号', width: '150px' },
    { key: 'paymentChannel', header: '支付渠道', width: '150px' },
    { key: 'amount', header: '金额', width: '120px', sortable: true },
    { key: 'status', header: '状态', width: '100px' },
    { key: 'user', header: '用户', width: '160px' },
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
        const { data, error } = await useFetch('/api/admin/orders', {
            query: {
                page: pagination.value.currentPage,
                perPage: pagination.value.perPage,
                ...params,
            },
        })

        if (data.value?.statusCode === 200) {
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

// 同步爱发电订单
const handleSync = async () => {
    syncLoading.value = true
    try {
        const { data, error } = await useFetch('/api/afdian/sync', {
            method: 'POST',
            body: {
                page: 1,
                per_page: 100,
            },
        })
        if (data.value?.statusCode === 200) {
            toast.success({
                title: '同步成功',
                description: `同步完成，更新了 ${data.value.data?.count || 0} 条订单`,
                duration: 3000,
            })
            await fetchOrders()
            return
        }
        throw new Error(getErrorMessage(error.value) || '同步失败')
    } catch (error: any) {
        toast.danger({
            title: '同步失败',
            description: error.message || '同步失败',
            duration: 5000,
        })
    } finally {
        syncLoading.value = false
    }
}

// 处理超时订单
const handleExpire = async () => {
    expireLoading.value = true
    try {
        const { data, error } = await useFetch('/api/admin/orders/expire', { method: 'POST' })
        if (data.value?.statusCode === 200) {
            toast.success({
                title: '处理完成',
                description: `已处理 ${data.value.data?.count} 条超时订单`,
                duration: 3000,
            })
            await fetchOrders()
            return
        }
        throw new Error(getErrorMessage(error.value) || '处理超时订单失败')
    } catch (error: any) {
        toast.danger({
            title: '处理失败',
            description: error.message || '处理超时订单失败',
            duration: 5000,
        })
    } finally {
        expireLoading.value = false
    }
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
.admin-page {
    width: 100%;
    max-width: 1500px;
    margin: 0 auto;
    padding: 24px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.admin-card {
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

.actions-body {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
}

.welcome-text {
    margin: 0;
    font-size: 14px;
    line-height: 1.6;
}

.button-group {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.channel-tag {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 4px;
    color: var(--caomei-color-on-solid);
    font-size: 12px;
    line-height: 1.5;
}

.table-action-btn {
    --caomei-button-height: 32px;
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

@media (width <= 600px) {
    .admin-page {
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
