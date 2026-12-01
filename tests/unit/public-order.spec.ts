// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { toPublicOrder } from '@/server/utils/order'

describe('toPublicOrder', () => {
    it('only exposes whitelisted fields', () => {
        const createdAt = new Date('2024-01-01T00:00:00Z')
        const updatedAt = new Date('2024-01-02T00:00:00Z')
        const order = {
            id: 'order-1',
            customOrderId: 'custom-1',
            status: 'PAID',
            amount: '12.30',
            currency: 'CNY',
            paymentChannel: 'afdian',
            createdAt,
            updatedAt,
            rawData: {
                address_person: '张三',
                address_phone: '13800000000',
                addres_address: '某地址',
            },
            metaData: {
                user_name: '张三',
                user_id: 'u1',
            },
            userId: 'user-1',
        } as any

        const result = toPublicOrder(order)

        expect(result).toEqual({
            id: 'order-1',
            customOrderId: 'custom-1',
            status: 'PAID',
            amount: 12.3,
            currency: 'CNY',
            paymentChannel: 'afdian',
            createdAt,
            updatedAt,
        })
        expect(result).not.toHaveProperty('rawData')
        expect(result).not.toHaveProperty('metaData')
        expect(result).not.toHaveProperty('userId')
    })
})
