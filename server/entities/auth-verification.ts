import { Entity, Column, Index } from 'typeorm'
import { BaseEntity } from './base-entity'

@Entity('verification')
@Index(['identifier'])
export class AuthVerification extends BaseEntity {
    @Column({ type: 'varchar', length: 255 })
    identifier: string

    @Column({ type: 'text' })
    value: string

    @Column({ type: 'timestamp with time zone' })
    expiresAt: Date
}
