import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { Plan } from '@/server/entities/plan'
import { createApiResponse } from '@/server/types/api'
import { assertSameOrigin } from '@/server/utils/request'
import { createLocalizedValidationError } from '@/server/utils/i18n'
import { recordAuditLog } from '@/server/utils/audit'

const planSchema = z.object({
    paymentChannel: z.string({ error: 'validation.invalidInput' }).default('afdian').optional(),
    channelPlanId: z.string({ error: 'validation.channelPlanIdRequired' }),
    title: z.string({ error: 'validation.titleRequired' }).min(1, 'validation.titleRequired'),
    amount: z.number({ error: 'validation.amountInvalid' }).positive('validation.amountInvalid'),
    currency: z.string({ error: 'validation.currencyInvalid' }).min(1, 'validation.currencyInvalid').max(10, 'validation.currencyInvalid').default('CNY').optional(),
    productType: z.number({ error: 'validation.productTypeInvalid' }).int('validation.productTypeInvalid').refine((v) => v === 0 || v === 1, 'validation.productTypeInvalid').default(0),
    month: z.number({ error: 'validation.monthNonNegativeInvalid' }).int('validation.monthNonNegativeInvalid').min(0, 'validation.monthNonNegativeInvalid').max(36, 'validation.monthNonNegativeInvalid').optional(),
    skuDetail: z.array(z.unknown(), { error: 'validation.skuInvalid' }).optional(),
    showAmount: z.number({ error: 'validation.amountInvalid' }).positive('validation.amountInvalid').optional(),
    discount: z.number({ error: 'validation.discountInvalid' }).min(0, 'validation.discountInvalid').max(10, 'validation.discountInvalid').optional(),
    description: z.string({ error: 'validation.invalidInput' }).optional(),
    enabled: z.boolean({ error: 'validation.booleanInvalid' }).default(true),
})

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const actor = await requireAdmin(event)
    try {
        const body = await readBody(event)
        const data = await planSchema.parseAsync(body)
        const dataSource = await getDataSource()
        const planRepository = dataSource.getRepository(Plan)
        const plan = planRepository.create({
            ...data,
            amount: data.amount.toFixed(2),
            showAmount: data.showAmount?.toFixed(2),
            discount: data.discount?.toFixed(2),
        })
        await planRepository.save(plan)
        await recordAuditLog(event, {
            action: 'plan.create',
            actorId: actor.id,
            metadata: { planId: plan.id, title: plan.title, paymentChannel: plan.paymentChannel, amount: plan.amount },
        })
        return createApiResponse(plan)
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
