import type { H3Event } from 'h3'
import { getDataSource } from './database'
import { AuditLog } from '@/server/entities/audit-log'

export interface AuditRecordInput {
    action: string
    actorId?: string | null
    targetUserId?: string | null
    metadata?: Record<string, unknown> | null
}

export async function recordAuditLog(event: H3Event | null | undefined, input: AuditRecordInput): Promise<void> {
    const dataSource = await getDataSource()
    const repo = dataSource.getRepository(AuditLog)
    const headers = event?.node?.req?.headers || {}
    const forwardedFor = headers['x-forwarded-for']
    const ipAddress = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor)?.split(',')[0]?.trim()
        || (headers['x-real-ip'] as string | undefined)
        || null
    const userAgent = typeof headers['user-agent'] === 'string' ? headers['user-agent'].slice(0, 512) : null
    await repo.save(repo.create({
        actorId: input.actorId ?? null,
        targetUserId: input.targetUserId ?? null,
        action: input.action,
        metadata: input.metadata ?? null,
        ipAddress,
        userAgent,
    }))
}
