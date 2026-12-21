<template>
    <div class="admin-page">
        <CaomeiCard
            class="admin-card page-actions-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h1 class="card-title">
                    验证码管理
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
                    清理无效验证码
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
                    验证码列表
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
                            {{ row.used ? '已用' : '未用' }}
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
import { formatDate } from '@/utils/format'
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
    { key: 'type', header: '类型', width: '120px' },
    { key: 'code', header: '验证码', width: '150px' },
    { key: 'user', header: '用户', width: '160px' },
    { key: 'used', header: '是否已用', width: '100px' },
    { key: 'expiresAt', header: '过期时间', width: '180px', sortable: false },
    { key: 'createdAt', header: '创建时间', width: '180px', sortable: true },
]

const sortState = ref<{ sort?: string, order?: string }>({})

const formatCodeType = (type: string) => {
    switch (type) {
        case 'email_verify':
            return '邮箱验证'
        case 'reset_password':
            return '重置密码'
        default:
            return '未知类型'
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
        throw new Error(getErrorMessage(error.value) || '获取失败')
    } catch (error: any) {
        toast.danger({
            title: '错误',
            description: error.message || '获取失败',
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
                title: '清理完成',
                description: `已清理 ${data.value.data?.count || 0} 条无效验证码`,
                duration: 3000,
            })
            await fetchCodes()
            return
        }
        throw new Error(getErrorMessage(error.value) || '清理失败')
    } catch (error: any) {
        toast.danger({
            title: '清理失败',
            description: error.message || '清理失败',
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
