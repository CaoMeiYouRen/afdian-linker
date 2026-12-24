import type { H3Event } from 'h3'
import { getDataSource } from './database'
import { AuditLog } from '@/server/entities/audit-log'

export interface AuditRecordInput {
    action: string
    actorId?: string | null
    targetUserId?: string | null
    metadata?: Record<string, unknown> | null
}

const SENSITIVE_KEY_PATTERN = /pass(?:word|wd|phrase)?|pwd|secret|token|cookie|authorization|auth[-_]?header|api[-_]?key|session|credential|jwt|private[-_]?key/i
const NON_SENSITIVE_KEY_PATTERN = /^(?:bypass|bypassed|passed|passenger|compass|passive|ispassed)$/i
const MAX_METADATA_DEPTH = 4
const MAX_METADATA_ITEMS = 50
const MAX_METADATA_KEYS = 50
const MAX_METADATA_STRING = 512

function sanitizeAuditValue(value: unknown, depth: number): unknown {
    if (value === null || value === undefined) {
        return value ?? null
    }
    if (typeof value === 'string') {
        return value.length > MAX_METADATA_STRING ? `${value.slice(0, MAX_METADATA_STRING)}…` : value
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
        return value
    }
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? '[invalid-date]' : value.toISOString()
    }
    if (depth >= MAX_METADATA_DEPTH) {
        return '[truncated]'
    }
    if (Array.isArray(value)) {
        return value.slice(0, MAX_METADATA_ITEMS).map((item) => sanitizeAuditValue(item, depth + 1))
    }
    if (typeof value === 'object') {
        const output: Record<string, unknown> = Object.create(null)
        let keyCount = 0
        for (const key in value as Record<string, unknown>) {
            if (!Object.prototype.hasOwnProperty.call(value, key)) {
                continue
            }
            if (keyCount >= MAX_METADATA_KEYS) {
                break
            }
            keyCount += 1
            const child = (value as Record<string, unknown>)[key]
            if (SENSITIVE_KEY_PATTERN.test(key) && !NON_SENSITIVE_KEY_PATTERN.test(key)) {
                output[key] = '[redacted]'
            } else {
                output[key] = sanitizeAuditValue(child, depth + 1)
            }
        }
        return output
    }
    return '[unsupported]'
}

export function sanitizeAuditMetadata(metadata?: Record<string, unknown> | null): Record<string, unknown> | null {
    if (!metadata) {
        return null
    }
    return sanitizeAuditValue(metadata, 0) as Record<string, unknown>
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
        action: String(input.action || '').slice(0, 100),
        metadata: sanitizeAuditMetadata(input.metadata),
        ipAddress,
        userAgent,
    }))
}
