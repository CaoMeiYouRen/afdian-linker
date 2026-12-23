<template>
    <div class="admin-page">
        <CaomeiCard
            class="admin-card page-actions-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h1 class="card-title">
                    {{ t('admin.codesTitle') }}
                </h1>
            </div>
            <div class="actions-body card-body">
                <CaomeiButton
                    variant="primary"
                    tone="danger"
                    :loading="cleanupLoading"
                    class="cleanup-btn"
                    @click="handleCleanup"
                >
                    <template #icon>
                        <BrushCleaning
                            :size="18"
                            aria-hidden="true"
                        />
                    </template>
                    {{ t('admin.cleanup') }}
                </CaomeiButton>
            </div>
        </CaomeiCard>

        <CaomeiCard
            class="admin-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h2 class="card-title">
                    {{ t('admin.codeList') }}
                </h2>
            </div>
            <div class="card-body">
                <CaomeiDataTable
                    :data="codes"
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
                    <template #cell-type="{row}">
                        <CaomeiTag
                            :tone="row.type === 'email_verify' ? 'primary' : 'success'"
                            variant="soft"
                            size="sm"
                        >
                            {{ formatCodeType(row.type) }}
                        </CaomeiTag>
                    </template>
                    <template #cell-code="{row}">
                        <CaomeiTooltip>
                            <CaomeiTooltipTrigger
                                as-child
                                unstyled
                            >
                                <CaomeiTag
                                    variant="soft"
                                    size="sm"
                                >
                                    {{ shortText(row.code) }}
                                </CaomeiTag>
                            </CaomeiTooltipTrigger>
                            <CaomeiTooltipContent side="top">
                                {{ row.code }}
                            </CaomeiTooltipContent>
                        </CaomeiTooltip>
                    </template>
                    <template #cell-user="{row}">
                        <CaomeiTag
                            variant="soft"
                            size="sm"
                        >
                            {{ row.user.nickname || row.user.email || shortText(row.user.id) }}
                        </CaomeiTag>
                    </template>
                    <template #cell-used="{row}">
                        <CaomeiTag
                            :tone="row.used ? 'success' : 'warning'"
                            variant="soft"
                            size="sm"
                        >
                            {{ row.used ? t('admin.used') : t('admin.unused') }}
                        </CaomeiTag>
                    </template>
                    <template #cell-expiresAt="{row}">
                        {{ formatDate(row.expiresAt) }}
                    </template>
                    <template #cell-createdAt="{row}">
                        {{ formatDate(row.createdAt) }}
                    </template>
                </CaomeiDataTable>
            </div>
        </CaomeiCard>
    </div>
</template>

<script setup lang="ts">
import type { DataTableColumn, DataTablePageEvent, DataTableSortEvent } from 'caomei-ui'
import { useToast as useCaomeiToast } from 'caomei-ui'
import { BrushCleaning } from '@lucide/vue'
import { shortText } from '@/utils/short-text'

definePageMeta({
})

interface VerificationCodeRow {
    id: string
    type: string
    code: string
    used: boolean
    expiresAt: string
    createdAt: string
    user: {
        id: string
        nickname?: string | null
        email?: string | null
    }
}

const toast = useCaomeiToast()
const { t } = useI18n()
const { formatDate } = useAppFormat()
usePageSeo('adminVerificationCodes')
const loading = ref(false)
const cleanupLoading = ref(false)
const codes = ref<VerificationCodeRow[]>([])
const pagination = ref({
    currentPage: 1,
    perPage: 20,
    totalPages: 0,
    totalItems: 0,
})

const columns: DataTableColumn<VerificationCodeRow>[] = [
    { key: 'id', header: 'ID', width: '80px' },
    { key: 'type', header: t('admin.type'), width: '120px' },
    { key: 'code', header: t('admin.code'), width: '150px' },
    { key: 'user', header: t('admin.user'), width: '160px' },
    { key: 'used', header: t('admin.usedHeader'), width: '100px' },
    { key: 'expiresAt', header: t('admin.expiresAt'), width: '180px', sortable: false },
    { key: 'createdAt', header: t('admin.createdAt'), width: '180px', sortable: true },
]

const sortState = ref<{ sort?: string, order?: string }>({})

const formatCodeType = (type: string) => {
    switch (type) {
        case 'email_verify':
            return t('admin.typeEmailVerify')
        case 'reset_password':
            return t('admin.typeResetPassword')
        default:
            return t('admin.typeUnknown')
    }
}

// 获取验证码列表
const fetchCodes = async (params = {}) => {
    loading.value = true
    try {
        const { data, error } = await useFetch('/api/admin/verification-codes', {
            query: {
                page: pagination.value.currentPage,
                perPage: pagination.value.perPage,
                ...params,
            },
        })

        if (data.value?.statusCode === 200) {
            codes.value = data.value.data.items
            pagination.value = data.value.data.pagination
            return
        }
        throw new Error(getErrorMessage(error.value) || t('admin.fetchFailed'))
    } catch (error: any) {
        toast.danger({
            title: t('common.error'),
            description: error.message || t('admin.fetchFailed'),
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}

const handlePageChange = (event: DataTablePageEvent) => {
    pagination.value.currentPage = event.page
    pagination.value.perPage = event.rows
    fetchCodes({ ...sortState.value })
}

const handleSortChange = (event: DataTableSortEvent) => {
    sortState.value = event.sortField && event.sortOrder
        ? { sort: event.sortField, order: event.sortOrder.toUpperCase() }
        : {}
    pagination.value.currentPage = 1
    fetchCodes({ ...sortState.value })
}

const handleCleanup = async () => {
    cleanupLoading.value = true
    try {
        const { data, error } = await useFetch('/api/admin/verification-codes/cleanup', { method: 'POST' })
        if (data.value?.statusCode === 200) {
            toast.success({
                title: t('admin.cleanupDone'),
                description: t('admin.cleanupDesc', { count: data.value.data?.count || 0 }),
                duration: 3000,
            })
            await fetchCodes()
            return
        }
        throw new Error(getErrorMessage(error.value) || t('admin.cleanupFailed'))
    } catch (error: any) {
        toast.danger({
            title: t('admin.cleanupFailed'),
            description: error.message || t('admin.cleanupFailed'),
            duration: 5000,
        })
    } finally {
        cleanupLoading.value = false
    }
}

onMounted(() => {
    fetchCodes()
})
</script>

<style lang="scss" scoped>
.admin-page {
    width: 100%;
    max-width: 1400px;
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
    justify-content: flex-end;
}

.cleanup-btn {
    --caomei-button-height: 40px;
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
