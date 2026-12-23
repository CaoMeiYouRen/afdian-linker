<template>
    <div class="admin-page">
        <CaomeiCard
            class="admin-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h1 class="card-title">
                    {{ t('admin.plansTitle') }}
                </h1>
            </div>
            <div class="actions-body card-body">
                <p class="welcome-text">
                    {{ t('admin.welcomePrefix') }}<b>{{ userStore.userInfo?.nickname || t('admin.defaultUser') }}</b>{{ t('admin.welcomePlansSuffix') }}
                </p>
                <div class="button-group">
                    <CaomeiButton
                        variant="primary"
                        @click="openCreateDialog"
                    >
                        <template #icon>
                            <Plus
                                :size="18"
                                aria-hidden="true"
                            />
                        </template>
                        {{ t('admin.newPlan') }}
                    </CaomeiButton>
                    <CaomeiButton
                        variant="secondary"
                        tone="neutral"
                        :loading="loading"
                        @click="fetchPlans()"
                    >
                        <template #icon>
                            <RefreshCw
                                :size="18"
                                aria-hidden="true"
                            />
                        </template>
                        {{ t('admin.refreshList') }}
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
                    {{ t('admin.planList') }}
                </h2>
            </div>
            <div class="card-body">
                <CaomeiDataTable
                    :data="plans"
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
                    <template #cell-paymentChannel="{row}">
                        <span
                            class="channel-tag"
                            :style="{backgroundColor: getChannelColor(row.paymentChannel)}"
                        >
                            {{ formatChannel(row.paymentChannel) }}
                        </span>
                    </template>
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
                    <template #cell-channelPlanId="{row}">
                        <CaomeiTooltip>
                            <CaomeiTooltipTrigger
                                as-child
                                unstyled
                            >
                                <span>{{ shortText(row.channelPlanId) }}</span>
                            </CaomeiTooltipTrigger>
                            <CaomeiTooltipContent side="top">
                                {{ row.channelPlanId }}
                            </CaomeiTooltipContent>
                        </CaomeiTooltip>
                    </template>
                    <template #cell-enabled="{row}">
                        <div class="enabled-cell">
                            <CaomeiSwitch
                                v-model="row.enabled"
                                :disabled="Boolean(row._enabling)"
                                :label="t('admin.enablePlan', {title: row.title})"
                                @change="toggleEnabled(row)"
                            />
                            <CaomeiProgressSpinner
                                v-if="row._enabling"
                                size="sm"
                                class="switch-spinner"
                            />
                        </div>
                    </template>
                    <template #cell-amount="{row}">
                        {{ formatCurrency(row.amount, row.currency) }}
                    </template>
                    <template #cell-showAmount="{row}">
                        <span v-if="row.showAmount">{{ formatCurrency(row.showAmount, row.currency) }}</span>
                        <span v-else>-</span>
                    </template>
                    <template #cell-discount="{row}">
                        <span v-if="row.discount">{{ row.discount }}</span>
                        <span v-else>-</span>
                    </template>
                    <template #cell-createdAt="{row}">
                        {{ formatDate(row.createdAt) }}
                    </template>
                    <template #cell-updatedAt="{row}">
                        {{ formatDate(row.updatedAt) }}
                    </template>
                    <template #cell-actions="{row}">
                        <div class="row-actions">
                            <CaomeiTooltip>
                                <CaomeiTooltipTrigger
                                    as-child
                                    unstyled
                                >
                                    <CaomeiButton
                                        icon-only
                                        variant="ghost"
                                        tone="primary"
                                        :label="t('admin.edit')"
                                        class="table-action-btn"
                                        @click="openEditDialog(row)"
                                    >
                                        <template #icon>
                                            <Pencil
                                                :size="16"
                                                aria-hidden="true"
                                            />
                                        </template>
                                    </CaomeiButton>
                                </CaomeiTooltipTrigger>
                                <CaomeiTooltipContent side="top">
                                    {{ t('admin.edit') }}
                                </CaomeiTooltipContent>
                            </CaomeiTooltip>
                            <CaomeiTooltip>
                                <CaomeiTooltipTrigger
                                    as-child
                                    unstyled
                                >
                                    <CaomeiButton
                                        icon-only
                                        variant="ghost"
                                        tone="danger"
                                        :label="t('admin.delete')"
                                        class="table-action-btn"
                                        @click="handleDelete(row)"
                                    >
                                        <template #icon>
                                            <Trash2
                                                :size="16"
                                                aria-hidden="true"
                                            />
                                        </template>
                                    </CaomeiButton>
                                </CaomeiTooltipTrigger>
                                <CaomeiTooltipContent side="top">
                                    {{ t('admin.delete') }}
                                </CaomeiTooltipContent>
                            </CaomeiTooltip>
                        </div>
                    </template>
                </CaomeiDataTable>
            </div>
        </CaomeiCard>

        <CaomeiDialog
            v-model:open="planDialog"
            :title="editingPlan ? t('admin.editPlan') : t('admin.newPlan')"
            size="md"
        >
            <CaomeiForm
                class="plan-form"
                novalidate
                @submit="handleSubmit"
            >
                <div class="form-grid">
                    <CaomeiFormItem
                        :label="t('admin.titleLabel')"
                        name="title"
                        :model-value="planForm.title"
                        required
                    >
                        <template #default="field">
                            <CaomeiInput
                                :id="field.id"
                                v-model="planForm.title"
                                :name="field.name"
                                :placeholder="t('admin.titlePlaceholder')"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        :label="t('admin.channel')"
                        name="paymentChannel"
                        :model-value="planForm.paymentChannel"
                        required
                    >
                        <template #default="field">
                            <CaomeiSelect
                                :id="field.id"
                                v-model="planForm.paymentChannel"
                                :name="field.name"
                                :options="paymentChannels"
                                option-label="title"
                                option-value="value"
                                :placeholder="t('admin.selectChannel')"
                                class="form-select"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        :label="t('admin.channelPlanId')"
                        name="channelPlanId"
                        :model-value="planForm.channelPlanId"
                        required
                    >
                        <template #default="field">
                            <CaomeiInput
                                :id="field.id"
                                v-model="planForm.channelPlanId"
                                :name="field.name"
                                :placeholder="t('admin.channelPlanIdPlaceholder')"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        :label="t('admin.currency')"
                        name="currency"
                        :model-value="planForm.currency"
                        required
                    >
                        <template #default="field">
                            <CaomeiSelect
                                :id="field.id"
                                v-model="planForm.currency"
                                :name="field.name"
                                :options="currencies"
                                option-label="title"
                                option-value="value"
                                :placeholder="t('admin.selectCurrency')"
                                class="form-select"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        :label="t('admin.amount')"
                        name="amount"
                        :model-value="planForm.amount"
                        required
                    >
                        <template #default="field">
                            <CaomeiInput
                                :id="field.id"
                                v-model="planForm.amount"
                                :name="field.name"
                                inputmode="decimal"
                                :placeholder="t('admin.amountPlaceholder')"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        :label="t('admin.type')"
                        name="productType"
                        :model-value="planForm.productType"
                        required
                    >
                        <template #default="field">
                            <CaomeiSelect
                                :id="field.id"
                                v-model="planForm.productType"
                                :name="field.name"
                                :options="productTypeOptions"
                                option-label="title"
                                option-value="value"
                                :placeholder="t('admin.selectType')"
                                class="form-select"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        :label="t('admin.months')"
                        name="month"
                        :model-value="planForm.month"
                        required
                    >
                        <template #default="field">
                            <CaomeiInput
                                :id="field.id"
                                :model-value="String(planForm.month ?? '')"
                                :name="field.name"
                                inputmode="numeric"
                                :placeholder="t('admin.monthsPlaceholder')"
                                :disabled="planForm.productType !== 0"
                                :aria-labelledby="field['aria-labelledby']"
                                @update:model-value="handleMonthInput"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        :label="t('admin.showAmount')"
                        name="showAmount"
                        :model-value="planForm.showAmount"
                    >
                        <template #default="field">
                            <CaomeiInput
                                :id="field.id"
                                v-model="planForm.showAmount"
                                :name="field.name"
                                inputmode="decimal"
                                :placeholder="t('admin.showAmountPlaceholder')"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        :label="t('admin.discount')"
                        name="discount"
                        :model-value="planForm.discount"
                    >
                        <template #default="field">
                            <CaomeiInput
                                :id="field.id"
                                v-model="planForm.discount"
                                :name="field.name"
                                inputmode="decimal"
                                :placeholder="t('admin.discountPlaceholder')"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                </div>
                <CaomeiFormItem
                    :label="t('admin.description')"
                    name="description"
                    :model-value="planForm.description"
                >
                    <template #default="field">
                        <CaomeiTextarea
                            :id="field.id"
                            v-model="planForm.description"
                            :name="field.name"
                            :rows="3"
                            :placeholder="t('admin.descriptionPlaceholder')"
                            :aria-labelledby="field['aria-labelledby']"
                        />
                    </template>
                </CaomeiFormItem>
                <div class="form-switch-row">
                    <span>{{ t('admin.enabled') }}</span>
                    <CaomeiSwitch
                        v-model="planForm.enabled"
                        :label="t('admin.enabled')"
                    />
                </div>
            </CaomeiForm>
            <template #footer>
                <CaomeiButton
                    variant="ghost"
                    @click="planDialog = false"
                >
                    {{ t('admin.cancel') }}
                </CaomeiButton>
                <CaomeiButton
                    variant="primary"
                    :loading="submitLoading"
                    @click="handleSubmit"
                >
                    {{ editingPlan ? t('admin.save') : t('admin.create') }}
                </CaomeiButton>
            </template>
        </CaomeiDialog>
    </div>
</template>

<script setup lang="ts">
import type { DataTableColumn, DataTablePageEvent, DataTableSortEvent } from 'caomei-ui'
import { useToast as useCaomeiToast } from 'caomei-ui'
import { Pencil, Plus, RefreshCw, Trash2 } from '@lucide/vue'
import { useUserStore } from '@/stores/user'
import { shortText } from '@/utils/short-text'
import type { Pagination } from '@/types/pagination'
import type { Plan } from '@/types/plan'

import { getChannelColor } from '@/utils/color'

const toast = useCaomeiToast()
const userStore = useUserStore()
const { t } = useI18n()
const { formatDate, formatCurrency, formatChannel } = useAppFormat()
usePageSeo('adminPlans')
const loading = ref(false)

const plans = ref<Plan[]>([])
const pagination = ref<Pagination>({
    currentPage: 1,
    perPage: 20,
    totalPages: 0,
    totalItems: 0,
})

const planDialog = ref(false)
const planForm = reactive<Plan>({
    title: '',
    amount: '',
    productType: 0,
    month: 0,
    showAmount: '',
    discount: '',
    description: '',
    enabled: true,
    currency: 'CNY',
    id: '',
    createdAt: '',
    updatedAt: '',
    _enabling: false,
    paymentChannel: 'afdian',
    channelPlanId: '',
})
const editingPlan = ref<Plan | null>(null)
const submitLoading = ref(false)

const paymentChannels = computed(() => [
    { title: t('admin.channelAfdian'), value: 'afdian' },
])

const currencies = computed(() => [
    { title: t('admin.currencyCNY'), value: 'CNY' },
])

const productTypeOptions = computed(() => [
    { title: t('admin.typeRegular'), value: 0 },
    { title: t('admin.typeSale'), value: 1 },
])

const columns: DataTableColumn<Plan>[] = [
    { key: 'title', header: t('admin.titleLabel'), width: '200px' },
    { key: 'paymentChannel', header: t('admin.channel'), width: '120px' },
    { key: 'channelPlanId', header: t('admin.channelPlanId'), width: '160px' },
    { key: 'currency', header: t('admin.currency'), width: '80px' },
    { key: 'amount', header: t('admin.amount'), width: '100px', sortable: true },
    { key: 'productType', header: t('admin.type'), width: '100px' },
    { key: 'month', header: t('admin.months'), width: '80px' },
    { key: 'showAmount', header: t('admin.showAmount'), width: '100px', sortable: true },
    { key: 'discount', header: t('admin.discount'), width: '80px' },
    { key: 'enabled', header: t('admin.enabled'), width: '80px', sortable: false },
    { key: 'createdAt', header: t('orders.createdAt'), width: '160px', sortable: true },
    { key: 'updatedAt', header: t('orders.updatedAt'), width: '160px', sortable: false },
    { key: 'actions', header: t('orders.actions'), width: '100px', sortable: false },
]

const sortState = ref<{ sort?: string, order?: string }>({})

function handleMonthInput(value: string) {
    planForm.month = value === '' ? 0 : Number(value)
}

const fetchPlans = async (params: Record<string, any> = {}) => {
    loading.value = true
    try {
        const { data, error } = await useFetch('/api/admin/plans', {
            query: {
                page: pagination.value.currentPage,
                perPage: pagination.value.perPage,
                ...params,
            },
        }) as any
        if (data.value?.statusCode === 200) {
            plans.value = data.value.data?.items
            pagination.value = data.value.data?.pagination
            return
        }
        throw new Error(error.value?.data?.message || error.value?.message || t('admin.fetchPlansFailed'))
    } catch (error: any) {
        toast.danger({
            title: t('common.error'),
            description: error.message || t('admin.fetchPlansFailed'),
            duration: 5000,
        })
    } finally {
        loading.value = false
    }
}

const handlePageChange = (event: DataTablePageEvent) => {
    pagination.value.currentPage = event.page
    pagination.value.perPage = event.rows
    fetchPlans({ ...sortState.value })
}

const handleSortChange = (event: DataTableSortEvent) => {
    sortState.value = event.sortField && event.sortOrder
        ? { sort: event.sortField, order: event.sortOrder.toUpperCase() }
        : {}
    pagination.value.currentPage = 1
    fetchPlans({ ...sortState.value })
}

const openCreateDialog = () => {
    editingPlan.value = null
    Object.assign(planForm, {
        title: '',
        amount: 0,
        productType: 0,
        month: 0,
        showAmount: 0,
        discount: 0,
        description: '',
        enabled: true,
        currency: 'CNY',
        id: '',
        createdAt: '',
        updatedAt: '',
        channelPlanId: '',
        paymentChannel: 'afdian',
    })
    planDialog.value = true
}

const openEditDialog = (plan: Plan) => {
    editingPlan.value = plan
    Object.assign(planForm, {
        title: plan.title,
        amount: plan.amount,
        productType: plan.productType,
        month: plan.month,
        showAmount: plan.showAmount ?? 0,
        discount: plan.discount ?? 0,
        description: plan.description ?? '',
        enabled: plan.enabled,
        currency: plan.currency,
        id: plan.id,
        createdAt: plan.createdAt,
        updatedAt: plan.updatedAt,
        channelPlanId: plan.channelPlanId,
        paymentChannel: plan.paymentChannel,
    })
    planDialog.value = true
}

const handleSubmit = async () => {
    if (submitLoading.value) {
        return
    }
    submitLoading.value = true
    try {
        const payload: Record<string, any> = { ...planForm }
        if (payload.amount !== null) {
            payload.amount = Number(payload.amount)
        }
        if (payload.showAmount !== null && payload.showAmount !== undefined) {
            payload.showAmount = Number(payload.showAmount)
        }
        if (payload.discount !== null && payload.discount !== undefined) {
            payload.discount = Number(payload.discount)
        }
        if (payload.month !== null && payload.month !== undefined) {
            payload.month = Number(payload.month)
        }
        if (payload.currency) {
            payload.currency = payload.currency.toUpperCase()
        } else {
            payload.currency = 'CNY'
        }
        let respData
        if (editingPlan.value && editingPlan.value.id) {
            const { data, error } = await useFetch(`/api/admin/plans/${editingPlan.value.id}`, {
                method: 'PUT',
                body: payload,
            }) as any
            respData = data.value
            if (respData?.statusCode !== 200) {
                throw new Error(error.value?.data?.message || error.value?.message || t('admin.operationFailed'))
            }
        } else {
            const { data, error } = await useFetch('/api/admin/plans/create', {
                method: 'POST',
                body: payload,
            }) as any
            respData = data.value
            if (respData?.statusCode !== 200) {
                throw new Error(error.value?.data?.message || error.value?.message || t('admin.operationFailed'))
            }
        }
        toast.success({
            title: t('common.success'),
            description: editingPlan.value ? t('admin.planUpdated') : t('admin.planCreated'),
            duration: 3000,
        })
        planDialog.value = false
        await fetchPlans()
    } catch (error: any) {
        toast.danger({
            title: t('common.error'),
            description: error.message || t('admin.operationFailed'),
            duration: 5000,
        })
    } finally {
        submitLoading.value = false
    }
}

const handleDelete = async (plan: Plan) => {
    if (!confirm(t('admin.deleteConfirm', { title: plan.title }))) {
        return
    }
    try {
        const { data, error } = await useFetch(`/api/admin/plans/${plan.id}`, { method: 'DELETE' }) as any
        const respData = data.value
        if (respData?.statusCode === 200) {
            toast.success({
                title: t('admin.deleted'),
                description: t('admin.planDeleted'),
                duration: 3000,
            })
            await fetchPlans()
            return
        }
        throw new Error(error.value?.data?.message || error.value?.message || t('admin.deleteFailed'))
    } catch (error: any) {
        toast.danger({
            title: t('common.error'),
            description: error.message || t('admin.deleteFailed'),
            duration: 5000,
        })
    }
}

const toggleEnabled = async (plan: Plan) => {
    plan._enabling = true
    try {
        const { data, error } = await useFetch(`/api/admin/plans/${plan.id}`, {
            method: 'PUT',
            body: { enabled: plan.enabled },
        }) as any
        const respData = data.value
        if (respData?.statusCode !== 200) {
            throw new Error(error.value?.data?.message || error.value?.message || t('admin.operationFailed'))
        }
        toast.success({
            title: t('admin.operationSuccess'),
            description: plan.enabled ? t('admin.planEnabled') : t('admin.planDisabled'),
            duration: 3000,
        })
    } catch (error: any) {
        plan.enabled = !plan.enabled // revert
        toast.danger({
            title: t('common.error'),
            description: error.message || t('admin.operationFailed'),
            duration: 5000,
        })
    } finally {
        plan._enabling = false
    }
}

onMounted(() => {
    fetchPlans()
})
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

.enabled-cell {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.switch-spinner {
    --caomei-progress-spinner-size: 16px;
}

.row-actions {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.table-action-btn {
    --caomei-button-height: 32px;
}

.plan-form {
    --caomei-form-gap: 14px;
    --caomei-select-max-width: 100%;
    --caomei-form-item-label-font-size: 13px;
    --caomei-form-item-label-gap: 6px;
}

.form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 16px;
}

.form-select {
    width: 100%;
}

.form-switch-row {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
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

    .form-grid {
        grid-template-columns: 1fr;
    }
}
</style>
