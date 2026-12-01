import { randomUUID } from 'crypto'
import { pick } from 'lodash-es'
import type { MetaData } from '@/types/order'
import type { Order } from '@/server/entities/order'

export interface PublicOrder {
    id: string
    customOrderId: string
    status: string
    amount: number
    currency: string
    paymentChannel: string
    createdAt: Date
    updatedAt: Date
}

/**
 * 公共 API 只暴露订单的有限字段，避免 rawData / metaData 中的收货人、电话、地址等 PII 外泄。
 */
export function toPublicOrder(order: Order): PublicOrder {
    return {
        id: order.id,
        customOrderId: order.customOrderId,
        status: order.status,
        amount: Number(order.amount),
        currency: order.currency,
        paymentChannel: order.paymentChannel,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
    }
}

/**
 * 生成订单ID
 * @param prefix 订单前缀
 * @returns 唯一订单ID
 */
export function generateOrderId(prefix: string = ''): string {
    const uuid = randomUUID({})
    return `${prefix.toLowerCase()}-${uuid}`
}

export function getOrderMetaData(data: any) {
    const _data = pick(data, [
        'plan_id',
        'plan_title',
        'user_id',
        'user_name',
        'product_type',
        'remark',
        'redeem_id',
        'user_private_id',
        'month',
    ]) as MetaData
    _data.product_type = Number(_data.product_type)
    return _data
}
