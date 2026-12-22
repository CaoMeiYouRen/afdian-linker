import { z } from 'zod'
import { createError } from 'h3'
import { getDataSource } from '@/server/utils/database'
import { Plan } from '@/server/entities/plan'
import { createApiResponse } from '@/server/types/api'
import { assertSameOrigin } from '@/server/utils/request'

const planSchema = z.object({
    paymentChannel: z.string().default('afdian').optional(),
    channelPlanId: z.string().optional(),
    title: z.string().min(1).optional(),
    amount: z.number().positive().optional(),
    productType: z.number().int().refine((v) => v === 0 || v === 1).optional(),
    month: z.number().int().min(1).max(36).optional(),
    skuDetail: z.array(z.object({
        skuId: z.string(),
        skuName: z.string(),
        quantity: z.number().int().min(1),
    })).optional(),
    showAmount: z.number().positive().optional(),
    discount: z.number().min(0).max(10).optional(),
    description: z.string().optional(),
    enabled: z.boolean().optional(),
})

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    await requireAdmin(event)
    try {
        const planId = getRouterParam(event, 'id')
        const data = await planSchema.parseAsync(await readBody(event))
        const dataSource = await getDataSource()
        const planRepository = dataSource.getRepository(Plan)
        const plan = await planRepository.findOneBy({ id: planId })
        if (!plan) {
            throw createError({ statusCode: 404, message: '方案不存在' })
        }
        await planRepository.save({
            ...plan,
            ...data,
            amount: data.amount?.toFixed(2),
            showAmount: data.showAmount?.toFixed(2),
            discount: data.discount?.toFixed(2),
        })
        return createApiResponse(plan)
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createError({
                statusCode: 400,
                message: error.issues.map((e) => e.message).join(', '),
                data: error.issues,
            })
        }
        throw error
    }
})
