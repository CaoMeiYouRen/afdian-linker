import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { Order, OrderStatus } from '@/server/entities/order'
import { Plan } from '@/server/entities/plan'
import { generateOrderId } from '@/server/utils/order'
import { paymentChannels } from '@/server/utils/channels'
import { createApiResponse } from '@/server/types/api'
import { assertSameOrigin } from '@/server/utils/request'
import { requireAuth } from '@/server/utils/auth'
import { createLocalizedError, createLocalizedValidationError } from '@/server/utils/i18n'

// 仅接收服务端校验所需的最小输入；金额/方案/渠道/月数/商品类型全部由服务端 Plan 派生
const orderSchema = z.object({
    planId: z.string({ error: 'validation.planIdInvalid' }).uuid('validation.planIdInvalid'),
    remark: z.string({ error: 'validation.remarkTooLong' }).max(255, 'validation.remarkTooLong').optional(),
})

export default defineEventHandler(async (event) => {
    try {
        assertSameOrigin(event)
        const auth = await requireAuth(event)
        const body = await readBody(event)
        const data = await orderSchema.parseAsync(body)

        const dataSource = await getDataSource()
        const planRepository = dataSource.getRepository(Plan)
        const orderRepository = dataSource.getRepository(Order)

        const plan = await planRepository.findOneBy({ id: data.planId })
        if (!plan || !plan.enabled) {
            throw createLocalizedError(event, 400, 'ORDER_PLAN_INVALID', 'errors.ORDER_PLAN_INVALID')
        }
        const channel = paymentChannels[plan.paymentChannel]
        if (!channel) {
            throw createLocalizedError(event, 400, 'ORDER_CHANNEL_UNSUPPORTED', 'errors.ORDER_CHANNEL_UNSUPPORTED')
        }

        const order = orderRepository.create({
            paymentChannel: plan.paymentChannel,
            customOrderId: generateOrderId(plan.paymentChannel),
            amount: plan.amount,
            status: OrderStatus.PENDING,
            currency: plan.currency || 'CNY',
            metaData: {
                month: plan.month ?? 1,
                remark: data.remark,
                plan_id: plan.channelPlanId,
                product_type: Number(plan.productType),
            },
            userId: auth.id,
            planId: plan.id,
        })

        await orderRepository.save(order)
        const paymentUrl = await channel.generatePayUrl(order)
        return createApiResponse({
            orderId: order.id,
            paymentUrl,
        })
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        if (error?.statusCode) {
            throw error
        }
        throw error
    }
})
