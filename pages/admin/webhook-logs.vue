<template>
    <div class="admin-page">
        <CaomeiCard
            class="admin-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h1 class="card-title">
                    {{ t('admin.webhookLogs') }}
                </h1>
            </div>
            <div class="card-body">
                <CaomeiDataTable
                    :data="logs"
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
                    <template #cell-createdAt="{row}">
                        {{ formatDate(row.createdAt) }}
                    </template>
                    <template #cell-payload="{row}">
                        <CaomeiButton
                            variant="ghost"
                            tone="primary"
                            size="sm"
                            @click="viewPayload(row.payload)"
                        >
                            {{ t('admin.viewData') }}
                        </CaomeiButton>
                    </template>
                </CaomeiDataTable>
            </div>
        </CaomeiCard>

        <CaomeiDialog
            v-model:open="dialog"
            :title="t('admin.webhookData')"
            size="lg"
        >
            <pre class="payload-preview">{{ JSON.stringify(currentPayload, null, 2) }}</pre>
            <template #footer>
                <CaomeiButton
                    variant="primary"
                    @click="dialog = false"
                >
                    {{ t('admin.close') }}
                </CaomeiButton>
            </template>
        </CaomeiDialog>
    </div>
</template>

<script setup lang="ts">
import type { DataTableColumn, DataTablePageEvent, DataTableSortEvent } from 'caomei-ui'
import { useToast as useCaomeiToast } from 'caomei-ui'
import type { WebhookLog } from '@/types/webhook-log'
import type { Pagination } from '@/types/pagination'

definePageMeta({
    // middleware: 'auth',
})

const toast = useCaomeiToast()
const { t } = useI18n()
const { formatDate } = useAppFormat()
usePageSeo('adminWebhookLogs')
const loading = ref(false)
const logs = ref<WebhookLog[]>([])
const dialog = ref(false)
const currentPayload = ref<unknown>(null)

const pagination = ref<Pagination>({
    currentPage: 1,
    perPage: 20,
    totalPages: 0,
    totalItems: 0,
})

const columns: DataTableColumn<WebhookLog>[] = [
    { key: 'id', header: 'ID', width: '200px' },
    { key: 'createdAt', header: t('admin.receivedAt'), width: '180px', sortable: true },
    { key: 'payload', header: t('admin.data'), width: '120px', sortable: false },
]

const sortState = ref<{ sort?: string, order?: string }>({})

// 获取日志列表
const fetchLogs = async (params = {}) => {
    loading.value = true
    try {
        const { data, error } = await useFetch('/api/admin/webhook-logs', {
            query: {
                page: pagination.value.currentPage,
                perPage: pagination.value.perPage,
                ...params,
            },
        })

        if (data.value?.statusCode === 200) {
            logs.value = data.value.data.items
            pagination.value = data.value.data.pagination
            return
        }
        throw new Error(getErrorMessage(error.value) || t('admin.fetchWebhookFailed'))
    } catch (error: any) {
        console.error(error)
        toast.danger({
            title: t('common.error'),
            description: error.message || t('admin.fetchLogsFailed'),
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}

// 查看payload数据
const viewPayload = (payload: unknown) => {
    currentPayload.value = payload
    dialog.value = true
}

const handlePageChange = (event: DataTablePageEvent) => {
    pagination.value.currentPage = event.page
    pagination.value.perPage = event.rows
    fetchLogs({ ...sortState.value })
}

const handleSortChange = (event: DataTableSortEvent) => {
    sortState.value = event.sortField && event.sortOrder
        ? { sort: event.sortField, order: event.sortOrder.toUpperCase() }
        : {}
    pagination.value.currentPage = 1
    fetchLogs({ ...sortState.value })
}

onMounted(() => {
    fetchLogs()
})
</script>

<style lang="scss" scoped>
.admin-page {
    width: 100%;
    max-width: 1400px;
    margin: 0 auto;
    padding: 24px;
    box-sizing: border-box;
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

.payload-preview {
    margin: 0;
    padding: 16px;
    max-height: 400px;
    overflow: auto;
    border-radius: 4px;
    background: var(--app-surface-muted);
    font-family: monospace;
    font-size: 13px;
    line-height: 1.5;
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
}
</style>
