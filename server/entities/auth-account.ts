import { Entity, Column, Index } from 'typeorm'
import { BaseEntity } from './base-entity'

@Entity('account')
@Index(['providerId', 'accountId'], { unique: true })
@Index(['userId'])
export class AuthAccount extends BaseEntity {
    @Column({ type: 'uuid' })
    userId: string

    @Column({ type: 'varchar', length: 255 })
    providerId: string

    @Column({ type: 'varchar', length: 255 })
    accountId: string

    @Column({ type: 'varchar', length: 255, nullable: true })
    accessToken?: string | null

    @Column({ type: 'varchar', length: 255, nullable: true })
    refreshToken?: string | null

    @Column({ type: 'text', nullable: true })
    idToken?: string | null

    @Column({ type: 'timestamp with time zone', nullable: true })
    accessTokenExpiresAt?: Date | null

    @Column({ type: 'timestamp with time zone', nullable: true })
    refreshTokenExpiresAt?: Date | null

    @Column({ type: 'varchar', length: 255, nullable: true })
    scope?: string | null

    @Column({ type: 'varchar', length: 255, nullable: true, select: false })
    password?: string | null
}
