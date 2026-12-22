import { Entity, Column, Index } from 'typeorm'
import { BaseEntity } from './base-entity'

@Entity('session')
@Index(['token'], { unique: true })
@Index(['userId'])
export class AuthSession extends BaseEntity {
    @Column({ type: 'uuid' })
    userId: string

    @Column({ type: 'varchar', length: 255, unique: true })
    token: string

    @Column({ type: 'timestamp with time zone' })
    expiresAt: Date

    @Column({ type: 'varchar', length: 255, nullable: true })
    ipAddress?: string | null

    @Column({ type: 'varchar', length: 512, nullable: true })
    userAgent?: string | null
}
