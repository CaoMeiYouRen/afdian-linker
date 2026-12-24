import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { Plan } from '@/server/entities/plan'
import { createApiResponse } from '@/server/types/api'
import { assertSameOrigin } from '@/server/utils/request'
import { createLocalizedError, createLocalizedValidationError } from '@/server/utils/i18n'
import { recordAuditLog } from '@/server/utils/audit'

const planSchema = z.object({
    paymentChannel: z.string({ error: 'validation.invalidInput' }).default('afdian').optional(),
    channelPlanId: z.string({ error: 'validation.invalidInput' }).optional(),
    title: z.string({ error: 'validation.titleRequired' }).min(1, 'validation.titleRequired').optional(),
    amount: z.number({ error: 'validation.amountInvalid' }).positive('validation.amountInvalid').optional(),
    productType: z.number({ error: 'validation.productTypeInvalid' }).int('validation.productTypeInvalid').refine((v) => v === 0 || v === 1, 'validation.productTypeInvalid').optional(),
    month: z.number({ error: 'validation.monthInvalid' }).int('validation.monthInvalid').min(1, 'validation.monthInvalid').max(36, 'validation.monthInvalid').optional(),
    skuDetail: z.array(z.object({
        skuId: z.string({ error: 'validation.skuInvalid' }),
        skuName: z.string({ error: 'validation.skuInvalid' }),
        quantity: z.number({ error: 'validation.skuInvalid' }).int('validation.skuInvalid').min(1, 'validation.skuInvalid'),
    }), { error: 'validation.skuInvalid' }).optional(),
    showAmount: z.number({ error: 'validation.amountInvalid' }).positive('validation.amountInvalid').optional(),
    discount: z.number({ error: 'validation.discountInvalid' }).min(0, 'validation.discountInvalid').max(10, 'validation.discountInvalid').optional(),
    description: z.string({ error: 'validation.invalidInput' }).optional(),
    enabled: z.boolean({ error: 'validation.booleanInvalid' }).optional(),
})

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const actor = await requireAdmin(event)
    try {
        const planId = getRouterParam(event, 'id')
        const rawBody = await readBody(event)
        const data = await planSchema.parseAsync(rawBody)
        const dataSource = await getDataSource()
        const planRepository = dataSource.getRepository(Plan)
        const plan = await planRepository.findOneBy({ id: planId })
        if (!plan) {
            throw createLocalizedError(event, 404, 'ADMIN_PLAN_NOT_FOUND', 'errors.ADMIN_PLAN_NOT_FOUND')
        }
        await planRepository.save({
            ...plan,
            ...data,
            amount: data.amount?.toFixed(2),
            showAmount: data.showAmount?.toFixed(2),
            discount: data.discount?.toFixed(2),
        })
        await recordAuditLog(event, {
            action: 'plan.update',
            actorId: actor.id,
            metadata: { planId: plan.id, changedFields: rawBody && typeof rawBody === 'object' ? Object.keys(rawBody) : Object.keys(data) },
        })
        return createApiResponse(plan)
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
