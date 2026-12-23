<template>
    <div class="admin-page">
        <CaomeiCard
            class="admin-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h1 class="card-title">
                    {{ t('admin.usersTitle') }}
                </h1>
            </div>
            <div class="card-body">
                <CaomeiDataTable
                    :data="users"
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
                    <template #cell-auth0Id="{row}">
                        <CaomeiTooltip v-if="row.auth0Id">
                            <CaomeiTooltipTrigger
                                as-child
                                unstyled
                            >
                                <span>{{ shortText(row.auth0Id) }}</span>
                            </CaomeiTooltipTrigger>
                            <CaomeiTooltipContent side="top">
                                {{ row.auth0Id }}
                            </CaomeiTooltipContent>
                        </CaomeiTooltip>
                        <span v-else>-</span>
                    </template>
                    <template #cell-email="{row}">
                        {{ row.email }}
                    </template>
                    <template #cell-role="{row}">
                        <CaomeiTag
                            :tone="row.role === UserRole.ADMIN ? 'danger' : 'primary'"
                            variant="solid"
                            size="sm"
                        >
                            {{ row.role === UserRole.ADMIN ? t('profile.admin') : t('profile.user') }}
                        </CaomeiTag>
                    </template>
                    <template #cell-createdAt="{row}">
                        {{ formatDate(row.createdAt) }}
                    </template>
                    <template #cell-updatedAt="{row}">
                        {{ formatDate(row.updatedAt) }}
                    </template>
                    <template #cell-actions="{row}">
                        <CaomeiButton
                            icon-only
                            variant="ghost"
                            tone="primary"
                            :label="t('admin.resetPassword')"
                            class="table-action-btn"
                            :loading="row.id === resettingId"
                            @click="handleResetPassword(row)"
                        >
                            <template #icon>
                                <RefreshCw
                                    :size="16"
                                    aria-hidden="true"
                                />
                            </template>
                        </CaomeiButton>
                    </template>
                </CaomeiDataTable>
            </div>
        </CaomeiCard>
    </div>
</template>

<script setup lang="ts">
import type { DataTableColumn, DataTablePageEvent, DataTableSortEvent } from 'caomei-ui'
import { useToast as useCaomeiToast } from 'caomei-ui'
import { RefreshCw } from '@lucide/vue'
import { shortText } from '@/utils/short-text'
import { UserRole, type User } from '@/types/user'
import type { Pagination } from '@/types/pagination'

definePageMeta({
    // middleware: 'auth',
})

const toast = useCaomeiToast()
const { t } = useI18n()
const { formatDate } = useAppFormat()
usePageSeo('adminUsers')
const loading = ref(false)
const users = ref<User[]>([])
const resettingId = ref('')
const pagination = ref<Pagination>({
    currentPage: 1,
    perPage: 20,
    totalPages: 0,
    totalItems: 0,
})

const columns: DataTableColumn<User>[] = [
    { key: 'id', header: 'ID', width: '200px' },
    { key: 'auth0Id', header: 'Auth0 Id', width: '200px' },
    { key: 'username', header: t('admin.username'), width: '150px', sortable: true },
    { key: 'nickname', header: t('admin.nickname'), width: '180px', sortable: false },
    { key: 'email', header: t('admin.email'), width: '200px' },
    { key: 'role', header: t('admin.role'), width: '120px' },
    { key: 'initialPassword', header: t('admin.initialPassword'), width: '150px' },
    { key: 'emailVerified', header: t('admin.emailVerified'), width: '150px' },
    { key: 'createdAt', header: t('admin.registeredAt'), width: '180px', sortable: true },
    { key: 'updatedAt', header: t('orders.updatedAt'), width: '180px', sortable: true },
    { key: 'actions', header: t('admin.actions'), width: '100px', sortable: false },
]

const sortState = ref<{ sort?: string, order?: string }>({})

// 获取用户列表
const fetchUsers = async (params = {}) => {
    loading.value = true
    try {
        const { data, error } = await useFetch('/api/admin/users', {
            query: {
                page: pagination.value.currentPage,
                perPage: pagination.value.perPage,
                ...params,
            },
        })

        if (data.value?.statusCode === 200) {
            users.value = data.value.data.items
            pagination.value = data.value.data.pagination
            return
        }
        throw new Error(getErrorMessage(error.value) || t('admin.fetchUsersFailed'))
    } catch (error: any) {
        toast.danger({
            title: t('common.error'),
            description: error.message || t('admin.fetchUsersFailed'),
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}

const handlePageChange = (event: DataTablePageEvent) => {
    pagination.value.currentPage = event.page
    pagination.value.perPage = event.rows
    fetchUsers({ ...sortState.value })
}

const handleSortChange = (event: DataTableSortEvent) => {
    sortState.value = event.sortField && event.sortOrder
        ? { sort: event.sortField, order: event.sortOrder.toUpperCase() }
        : {}
    pagination.value.currentPage = 1
    fetchUsers({ ...sortState.value })
}

// 重置用户密码
const handleResetPassword = async (_user: User) => {

}

onMounted(() => {
    fetchUsers()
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

.table-action-btn {
    --caomei-button-height: 32px;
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
