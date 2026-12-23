<template>
    <div class="admin-page">
        <CaomeiCard
            class="admin-card"
            variant="elevated"
            padding="none"
        >
            <div class="card-header">
                <h1 class="card-title">
                    方案管理
                </h1>
            </div>
            <div class="actions-body card-body">
                <p class="welcome-text">
                    欢迎 <b>{{ userStore.userInfo?.nickname || '用户' }}</b> 使用方案管理后台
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
                        新增方案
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
                    方案列表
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
                                :label="`启用方案 ${row.title}`"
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
                                        label="编辑"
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
                                    编辑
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
                                        label="删除"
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
                                    删除
                                </CaomeiTooltipContent>
                            </CaomeiTooltip>
                        </div>
                    </template>
                </CaomeiDataTable>
            </div>
        </CaomeiCard>

        <CaomeiDialog
            v-model:open="planDialog"
            :title="editingPlan ? '编辑方案' : '新增方案'"
            size="md"
        >
            <CaomeiForm
                class="plan-form"
                novalidate
                @submit="handleSubmit"
            >
                <div class="form-grid">
                    <CaomeiFormItem
                        label="标题"
                        name="title"
                        :model-value="planForm.title"
                        required
                    >
                        <template #default="field">
                            <CaomeiInput
                                :id="field.id"
                                v-model="planForm.title"
                                :name="field.name"
                                placeholder="请输入方案标题"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        label="支付渠道"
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
                                placeholder="请选择支付渠道"
                                class="form-select"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        label="渠道方案ID"
                        name="channelPlanId"
                        :model-value="planForm.channelPlanId"
                        required
                    >
                        <template #default="field">
                            <CaomeiInput
                                :id="field.id"
                                v-model="planForm.channelPlanId"
                                :name="field.name"
                                placeholder="请输入渠道方案ID"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        label="币种"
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
                                placeholder="请选择币种"
                                class="form-select"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        label="金额"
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
                                placeholder="请输入金额"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        label="类型"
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
                                placeholder="请选择类型"
                                class="form-select"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        label="月数"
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
                                placeholder="请输入月数"
                                :disabled="planForm.productType !== 0"
                                :aria-labelledby="field['aria-labelledby']"
                                @update:model-value="handleMonthInput"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        label="展示金额"
                        name="showAmount"
                        :model-value="planForm.showAmount"
                    >
                        <template #default="field">
                            <CaomeiInput
                                :id="field.id"
                                v-model="planForm.showAmount"
                                :name="field.name"
                                inputmode="decimal"
                                placeholder="请输入展示金额"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                    <CaomeiFormItem
                        label="折扣"
                        name="discount"
                        :model-value="planForm.discount"
                    >
                        <template #default="field">
                            <CaomeiInput
                                :id="field.id"
                                v-model="planForm.discount"
                                :name="field.name"
                                inputmode="decimal"
                                placeholder="请输入折扣"
                                :aria-labelledby="field['aria-labelledby']"
                            />
                        </template>
                    </CaomeiFormItem>
                </div>
                <CaomeiFormItem
                    label="描述"
                    name="description"
                    :model-value="planForm.description"
                >
                    <template #default="field">
                        <CaomeiTextarea
                            :id="field.id"
                            v-model="planForm.description"
                            :name="field.name"
                            :rows="3"
                            placeholder="请输入方案描述"
                            :aria-labelledby="field['aria-labelledby']"
                        />
                    </template>
                </CaomeiFormItem>
                <div class="form-switch-row">
                    <span>启用</span>
                    <CaomeiSwitch
                        v-model="planForm.enabled"
                        label="启用"
                    />
                </div>
            </CaomeiForm>
            <template #footer>
                <CaomeiButton
                    variant="ghost"
                    @click="planDialog = false"
                >
                    取消
                </CaomeiButton>
                <CaomeiButton
                    variant="primary"
                    :loading="submitLoading"
                    @click="handleSubmit"
                >
                    {{ editingPlan ? '保存' : '创建' }}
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
import { formatDate, formatCurrency, formatChannel } from '@/utils/format'
import { getChannelColor } from '@/utils/color'

const toast = useCaomeiToast()
const userStore = useUserStore()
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

const paymentChannels = [
    { title: '爱发电', value: 'afdian' },
]

const currencies = [
    { title: '人民币', value: 'CNY' },
]

const productTypeOptions = [
    { title: '常规方案', value: 0 },
    { title: '售卖方案', value: 1 },
]

const columns: DataTableColumn<Plan>[] = [
    { key: 'title', header: '标题', width: '200px' },
    { key: 'paymentChannel', header: '支付渠道', width: '120px' },
    { key: 'channelPlanId', header: '渠道方案ID', width: '160px' },
    { key: 'currency', header: '币种', width: '80px' },
    { key: 'amount', header: '金额', width: '100px', sortable: true },
    { key: 'productType', header: '类型', width: '100px' },
    { key: 'month', header: '月数', width: '80px' },
    { key: 'showAmount', header: '展示金额', width: '100px', sortable: true },
    { key: 'discount', header: '折扣', width: '80px' },
    { key: 'enabled', header: '启用', width: '80px', sortable: false },
    { key: 'createdAt', header: '创建时间', width: '160px', sortable: true },
    { key: 'updatedAt', header: '更新时间', width: '160px', sortable: false },
    { key: 'actions', header: '操作', width: '100px', sortable: false },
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
        throw new Error(error.value?.data?.message || error.value?.message || '获取方案列表失败')
    } catch (error: any) {
        toast.danger({
            title: '错误',
            description: error.message || '获取方案列表失败',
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
                throw new Error(error.value?.data?.message || error.value?.message || '操作失败')
            }
        } else {
            const { data, error } = await useFetch('/api/admin/plans/create', {
                method: 'POST',
                body: payload,
            }) as any
            respData = data.value
            if (respData?.statusCode !== 200) {
                throw new Error(error.value?.data?.message || error.value?.message || '操作失败')
            }
        }
        toast.success({
            title: '成功',
            description: editingPlan.value ? '方案已更新' : '方案已创建',
            duration: 3000,
        })
        planDialog.value = false
        await fetchPlans()
    } catch (error: any) {
        toast.danger({
            title: '错误',
            description: error.message || '操作失败',
            duration: 5000,
        })
    } finally {
        submitLoading.value = false
    }
}

const handleDelete = async (plan: Plan) => {
    if (!confirm(`确定要删除方案「${plan.title}」吗？`)) {
        return
    }
    try {
        const { data, error } = await useFetch(`/api/admin/plans/${plan.id}`, { method: 'DELETE' }) as any
        const respData = data.value
        if (respData?.statusCode === 200) {
            toast.success({
                title: '删除成功',
                description: '方案已删除',
                duration: 3000,
            })
            await fetchPlans()
            return
        }
        throw new Error(error.value?.data?.message || error.value?.message || '删除失败')
    } catch (error: any) {
        toast.danger({
            title: '错误',
            description: error.message || '删除失败',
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
            throw new Error(error.value?.data?.message || error.value?.message || '操作失败')
        }
        toast.success({
            title: '操作成功',
            description: `方案已${plan.enabled ? '启用' : '禁用'}`,
            duration: 3000,
        })
    } catch (error: any) {
        plan.enabled = !plan.enabled // revert
        toast.danger({
            title: '错误',
            description: error.message || '操作失败',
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
