import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { Order, OrderStatus } from '@/server/entities/order'
import { WebhookLog } from '@/server/entities/webhook-log'
import { getOrderMetaData } from '@/server/utils/order'
import { batchPushAllInOne } from '@/server/utils/push'
import { isValidWebhookToken } from '@/server/utils/webhook'

// 限制 Webhook 请求体大小，避免未受限的 JSON 解析造成内存压力
const MAX_WEBHOOK_BODY_BYTES = 256 * 1024

// 爱发电可能把可选字段返回为 null，这里统一收敛为空串，避免合法回调被 schema 拒绝
const optionalString = (max: number) => z.string().max(max).nullish().transform((value) => value ?? '')

const orderSchema = z.object({
    custom_order_id: z.string().min(1).max(255),
    out_trade_no: optionalString(255),
    status: z.coerce.number().int(),
    total_amount: z.coerce.number().finite().nonnegative(),
    plan_id: optionalString(255),
    user_id: optionalString(255),
    plan_title: optionalString(255),
    user_name: optionalString(255),
    product_type: z.coerce.number().int().nullish().transform((value) => value ?? 0),
    month: z.coerce.number().int().nullish().transform((value) => value ?? 1),
    remark: optionalString(255),
    discount: z.union([z.string(), z.number()]).nullish(),
    address_person: z.string().max(255).nullish(),
    address_phone: z.string().max(50).nullish(),
    addres_address: z.string().max(500).nullish(),
    redeem_id: z.string().max(255).nullish(),
    user_private_id: z.string().max(255).nullish(),
}).passthrough()

const webhookSchema = z.object({
    data: z.object({
        order: orderSchema,
    }).passthrough(),
}).passthrough()

type WebhookOrder = z.infer<typeof orderSchema>

export default defineEventHandler(async (event) => {
    const config = useRuntimeConfig()
    const query = getQuery(event)

    // fail-closed：未配置 token 或未提供 token 时一律拒绝
    if (!isValidWebhookToken(config.webhookToken, query.webhookToken)) {
        throw createError({
            statusCode: 401,
            message: 'Webhook Token 错误',
        })
    }

    const contentLength = Number(getHeader(event, 'content-length') || 0)
    if (contentLength > MAX_WEBHOOK_BODY_BYTES) {
        throw createError({
            statusCode: 413,
            message: '请求体过大',
        })
    }

    const rawBody = await readRawBody(event, 'utf8')
    if (!rawBody) {
        throw createError({
            statusCode: 400,
            message: '请求体为空',
        })
    }
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_WEBHOOK_BODY_BYTES) {
        throw createError({
            statusCode: 413,
            message: '请求体过大',
        })
    }

    let body: unknown
    try {
        body = JSON.parse(rawBody)
    } catch {
        throw createError({
            statusCode: 400,
            message: '请求体不是合法的 JSON',
        })
    }

    const parsed = webhookSchema.safeParse(body)
    if (!parsed.success) {
        throw createError({
            statusCode: 400,
            message: parsed.error.issues.map((issue) => issue.message).join(', '),
        })
    }

    const orderData = parsed.data.order as WebhookOrder
    // 保留爱发电原始字段，否则仅使用经过校验的字段
    const rawOrder = (body as { data: { order: Record<string, unknown> } }).data.order

    try {
        const dataSource = await getDataSource()
        // 记录 webhook 日志
        const logRepo = dataSource.getRepository(WebhookLog)
        await logRepo.save({
            payload: body,
        })

        const desp = `
订单号: ${orderData.custom_order_id}
平台订单号: ${orderData.out_trade_no}
用户ID: ${orderData.user_id}
方案ID: ${orderData.plan_id}
购买月数: ${orderData.month}
金额: ${orderData.total_amount} 元
订单状态: ${orderData.status === 2 ? '已支付' : '未支付/失败'}
备注: ${orderData.remark || '-'}
优惠: ${orderData.discount || '-'}
商品类型: ${orderData.product_type}
收货人: ${orderData.address_person || '-'}
收货电话: ${orderData.address_phone || '-'}
收货地址: ${orderData.addres_address || '-'}
`.trim()
        await batchPushAllInOne('新订单通知', desp)

        await dataSource.transaction(async (manager) => {
            // 保存订单
            const existingOrder = await manager.findOne(Order, {
                where: { customOrderId: orderData.custom_order_id },
            })

            if (existingOrder) {
                existingOrder.channelOrderId = orderData.out_trade_no || existingOrder.channelOrderId
                existingOrder.status = orderData.status === 2 ? OrderStatus.PAID : OrderStatus.FAILED
                existingOrder.amount = String(orderData.total_amount)
                existingOrder.rawData = rawOrder
                existingOrder.metaData = {
                    ...existingOrder.metaData,
                    ...getOrderMetaData(orderData),
                }
                await manager.save(existingOrder)
            } else {
                const newOrder = manager.create(Order, {
                    paymentChannel: 'afdian',
                    customOrderId: orderData.custom_order_id,
                    channelOrderId: orderData.out_trade_no || undefined,
                    status: orderData.status === 2 ? OrderStatus.PAID : OrderStatus.FAILED,
                    amount: String(orderData.total_amount),
                    currency: 'CNY',
                    rawData: rawOrder,
                    metaData: getOrderMetaData(orderData),
                })
                await manager.save(newOrder)
            }

        })

        return {
            ec: 200,
            em: '处理成功',
        }

    } catch (error: any) {
        console.error('Webhook处理失败:', error)
        return {
            ec: 500,
            em: error?.message || '服务器内部错误',
        }
    }
})
