import { z } from 'zod'
import { createError } from 'h3'
import { getDataSource } from '@/server/utils/database'
import { Order, OrderStatus } from '@/server/entities/order'
import { Plan } from '@/server/entities/plan'
import { generateOrderId } from '@/server/utils/order'
import { paymentChannels } from '@/server/utils/channels'
import { createApiResponse } from '@/server/types/api'
import { assertSameOrigin } from '@/server/utils/request'
import { requireAuth } from '@/server/utils/auth'

// 仅接收服务端校验所需的最小输入；金额/方案/渠道/月数/商品类型全部由服务端 Plan 派生
const orderSchema = z.object({
    planId: z.string().uuid('无效的方案 ID'),
    remark: z.string().max(255).optional(),
    metaData: z.record(z.string(), z.unknown()).optional(),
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
            throw createError({
                statusCode: 400,
                message: '方案不存在或已停用',
            })
        }
        const channel = paymentChannels[plan.paymentChannel]
        if (!channel) {
            throw createError({
                statusCode: 400,
                message: '不支持的支付渠道',
            })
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
            throw createError({
                statusCode: 400,
                message: error.issues.map((e) => e.message).join(', '),
                data: error.issues,
            })
        }
        if (error?.statusCode) {
            throw error
        }
        throw error
    }
})
