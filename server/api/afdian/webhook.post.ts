import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { Order, OrderStatus } from '@/server/entities/order'
import { WebhookLog } from '@/server/entities/webhook-log'
import { getOrderMetaData } from '@/server/utils/order'
import { batchPushAllInOne } from '@/server/utils/push'
import { isValidWebhookToken } from '@/server/utils/webhook'
import { createLocalizedError, createLocalizedValidationError, translateServer } from '@/server/utils/i18n'

// 限制 Webhook 请求体大小，避免未受限的 JSON 解析造成内存压力
const MAX_WEBHOOK_BODY_BYTES = 256 * 1024

// 爱发电可能把可选字段返回为 null，这里统一收敛为空串，避免合法回调被 schema 拒绝
const optionalString = (max: number) => z.string({ error: 'validation.invalidInput' }).max(max, 'validation.invalidInput').nullish().transform((value) => value ?? '')

const orderSchema = z.object({
    custom_order_id: z.string({ error: 'validation.invalidInput' }).min(1, 'validation.invalidInput').max(255, 'validation.invalidInput'),
    out_trade_no: optionalString(255),
    status: z.coerce.number({ error: 'validation.invalidInput' }).int('validation.invalidInput'),
    total_amount: z.coerce.number({ error: 'validation.invalidInput' }).finite('validation.invalidInput').nonnegative('validation.invalidInput'),
    plan_id: optionalString(255),
    user_id: optionalString(255),
    plan_title: optionalString(255),
    user_name: optionalString(255),
    product_type: z.coerce.number({ error: 'validation.invalidInput' }).int('validation.invalidInput').nullish().transform((value) => value ?? 0),
    month: z.coerce.number({ error: 'validation.invalidInput' }).int('validation.invalidInput').nullish().transform((value) => value ?? 1),
    remark: optionalString(255),
    discount: z.union([z.string(), z.number()], { error: 'validation.invalidInput' }).nullish(),
    address_person: z.string({ error: 'validation.invalidInput' }).max(255, 'validation.invalidInput').nullish(),
    address_phone: z.string({ error: 'validation.invalidInput' }).max(50, 'validation.invalidInput').nullish(),
    addres_address: z.string({ error: 'validation.invalidInput' }).max(500, 'validation.invalidInput').nullish(),
    redeem_id: z.string({ error: 'validation.invalidInput' }).max(255, 'validation.invalidInput').nullish(),
    user_private_id: z.string({ error: 'validation.invalidInput' }).max(255, 'validation.invalidInput').nullish(),
}, { error: 'validation.invalidInput' }).passthrough()

const webhookSchema = z.object({
    data: z.object({
        order: orderSchema,
    }, { error: 'validation.invalidInput' }).passthrough(),
}, { error: 'validation.invalidInput' }).passthrough()

type WebhookOrder = z.infer<typeof orderSchema>

export default defineEventHandler(async (event) => {
    const config = useRuntimeConfig()
    const query = getQuery(event)

    // fail-closed：未配置 token 或未提供 token 时一律拒绝
    if (!isValidWebhookToken(config.webhookToken, query.webhookToken)) {
        throw createLocalizedError(event, 401, 'WEBHOOK_TOKEN_INVALID', 'errors.WEBHOOK_TOKEN_INVALID')
    }

    const contentLength = Number(getHeader(event, 'content-length') || 0)
    if (contentLength > MAX_WEBHOOK_BODY_BYTES) {
        throw createLocalizedError(event, 413, 'WEBHOOK_BODY_TOO_LARGE', 'errors.WEBHOOK_BODY_TOO_LARGE')
    }

    const rawBody = await readRawBody(event, 'utf8')
    if (!rawBody) {
        throw createLocalizedError(event, 400, 'WEBHOOK_BODY_EMPTY', 'errors.WEBHOOK_BODY_EMPTY')
    }
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_WEBHOOK_BODY_BYTES) {
        throw createLocalizedError(event, 413, 'WEBHOOK_BODY_TOO_LARGE', 'errors.WEBHOOK_BODY_TOO_LARGE')
    }

    let body: unknown
    try {
        body = JSON.parse(rawBody)
    } catch {
        throw createLocalizedError(event, 400, 'WEBHOOK_INVALID_JSON', 'errors.WEBHOOK_INVALID_JSON')
    }

    const parsed = webhookSchema.safeParse(body)
    if (!parsed.success) {
        throw createLocalizedValidationError(event, parsed.error.issues)
    }

    const orderData = parsed.data.data.order as WebhookOrder
    // 保留爱发电原始字段，否则仅使用经过校验的字段
    const rawOrder = (body as { data: { order: Record<string, unknown> } }).data.order

    try {
        const dataSource = await getDataSource()
        // 记录 webhook 日志
        const logRepo = dataSource.getRepository(WebhookLog)
        await logRepo.save({
            payload: body,
        })

        const t = (key: string, params?: Record<string, string | number>) => translateServer(event, key, params)
        const desp = [
            `${t('errors.WEBHOOK_ORDER_NUMBER')}: ${orderData.custom_order_id}`,
            `${t('errors.WEBHOOK_PLATFORM_ORDER_NUMBER')}: ${orderData.out_trade_no}`,
            `${t('errors.WEBHOOK_USER_ID')}: ${orderData.user_id}`,
            `${t('errors.WEBHOOK_PLAN_ID')}: ${orderData.plan_id}`,
            `${t('errors.WEBHOOK_MONTHS')}: ${orderData.month}`,
            `${t('errors.WEBHOOK_AMOUNT')}: ${t('errors.WEBHOOK_AMOUNT_YUAN', { amount: orderData.total_amount })}`,
            `${t('errors.WEBHOOK_ORDER_STATUS')}: ${t(orderData.status === 2 ? 'errors.WEBHOOK_PAID' : 'errors.WEBHOOK_UNPAID')}`,
            `${t('errors.WEBHOOK_REMARK')}: ${orderData.remark || '-'}`,
            `${t('errors.WEBHOOK_DISCOUNT')}: ${orderData.discount || '-'}`,
            `${t('errors.WEBHOOK_PRODUCT_TYPE')}: ${orderData.product_type}`,
            `${t('errors.WEBHOOK_RECIPIENT')}: ${orderData.address_person || '-'}`,
            `${t('errors.WEBHOOK_PHONE')}: ${orderData.address_phone || '-'}`,
            `${t('errors.WEBHOOK_ADDRESS')}: ${orderData.addres_address || '-'}`,
        ].join('\n')
        await batchPushAllInOne(t('errors.WEBHOOK_NEW_ORDER'), desp)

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
            em: translateServer(event, 'errors.WEBHOOK_SUCCESS'),
        }

    } catch (error: any) {
        console.error('Webhook处理失败:', error)
        return {
            ec: 500,
            em: translateServer(event, 'errors.WEBHOOK_PROCESS_FAILED'),
        }
    }
})
