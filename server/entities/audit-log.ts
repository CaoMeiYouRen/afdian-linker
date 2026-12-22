import { Entity, Column, Index } from 'typeorm'
import { BaseEntity } from './base-entity'

@Entity('audit_log')
@Index(['actorId'])
@Index(['targetUserId'])
@Index(['action'])
export class AuditLog extends BaseEntity {
    @Column({ type: 'uuid', nullable: true })
    actorId?: string | null

    @Column({ type: 'uuid', nullable: true })
    targetUserId?: string | null

    @Column({ type: 'varchar', length: 100 })
    action: string

    @Column({ type: 'jsonb', nullable: true })
    metadata?: Record<string, unknown> | null

    @Column({ type: 'varchar', length: 100, nullable: true })
    ipAddress?: string | null

    @Column({ type: 'varchar', length: 512, nullable: true })
    userAgent?: string | null
}
