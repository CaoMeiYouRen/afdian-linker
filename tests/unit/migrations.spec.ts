// @vitest-environment node

import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
    baselineMigrations,
    getMigrationStatus,
    loadMigrations,
    parseCliArgs,
    resolveMigrationTable,
    rollbackMigrations,
    runMigrations,
} from '../../scripts/migrations/migrate.mjs'

interface FakeRow {
    id: string
    checksum: string
    applied_at?: string
    execution_ms?: number
}

function createFakeClient(options: { applied?: FakeRow[], tableExists?: boolean, failOn?: (sql: string) => boolean } = {}) {
    const state = {
        applied: new Map((options.applied || []).map((row) => [row.id, {
            applied_at: '2026-12-24T00:00:00.000Z',
            execution_ms: 0,
            ...row,
        }])),
        tableExists: options.tableExists ?? true,
        queries: [] as Array<{ sql: string, params: unknown[] }>,
        executedSql: [] as string[],
    }
    const client = {
        query: vi.fn(async (sql: string, params: unknown[] = []) => {
            state.queries.push({ sql, params })
            const trimmed = sql.trim()
            if (trimmed === 'BEGIN' || trimmed === 'COMMIT' || trimmed === 'ROLLBACK') {
                return { rows: [] }
            }
            if (/^CREATE TABLE IF NOT EXISTS ".*"/.test(trimmed)) {
                state.tableExists = true
                return { rows: [] }
            }
            if (trimmed.includes('pg_advisory_xact_lock')) {
                return { rows: [] }
            }
            if (trimmed.startsWith('SELECT id, checksum, applied_at, execution_ms FROM')) {
                if (!state.tableExists) {
                    throw Object.assign(new Error('relation "afdian_schema_migrations" does not exist'), { code: '42P01' })
                }
                return { rows: [...state.applied.values()].sort((a, b) => a.id.localeCompare(b.id)) }
            }
            if (trimmed.startsWith('SELECT checksum FROM')) {
                const row = state.applied.get(String(params[0]))
                return { rows: row ? [{ checksum: row.checksum }] : [] }
            }
            if (trimmed.startsWith('INSERT INTO')) {
                const [id, checksum, executionMs] = params as [string, string, number]
                state.applied.set(id, { id, checksum, applied_at: '2026-12-24T00:00:00.000Z', execution_ms: executionMs })
                return { rows: [] }
            }
            if (trimmed.startsWith('DELETE FROM')) {
                state.applied.delete(String(params[0]))
                return { rows: [] }
            }
            if (options.failOn?.(trimmed)) {
                throw new Error('boom')
            }
            state.executedSql.push(trimmed)
            return { rows: [] }
        }),
    }
    return { client, state }
}

const syntheticMigrations = [
    { id: '001-a', checksum: 'checksum-a', sql: 'SQL A', downSql: 'DOWN A' },
    { id: '002-b', checksum: 'checksum-b', sql: 'SQL B', downSql: 'DOWN B' },
]

describe('版本化数据库迁移 runner', () => {
    it('注册已有 T1 迁移并计算 SQL 校验和', async () => {
        const migrations = await loadMigrations()
        expect(migrations.length).toBeGreaterThanOrEqual(1)
        const t1: any = migrations.find((item: any) => item.id === '001-t1-better-auth')
        expect(t1).toBeTruthy()
        const sql = await readFile(path.resolve(process.cwd(), 'scripts/migrations/2026-12-22-t1-better-auth.sql'), 'utf8')
        expect(t1?.checksum).toBe(createHash('sha256').update(sql).digest('hex'))
        expect(t1?.downSql).toContain('DROP TABLE IF EXISTS afdian_audit_log')
        await expect(loadMigrations([{ id: 'bad', description: 'bad', sqlFile: '2026-12-22-t1-better-auth.sql', downSql: '' }])).rejects.toThrow(/缺少 sqlFile 或 downSql/)
    })

    it('校验迁移表前缀并支持自定义前缀', () => {
        expect(resolveMigrationTable({})).toBe('afdian_schema_migrations')
        expect(resolveMigrationTable({ ENTITY_PREFIX: 'custom_' })).toBe('custom_schema_migrations')
        expect(() => resolveMigrationTable({ ENTITY_PREFIX: 'bad-prefix' })).toThrow(/ENTITY_PREFIX/)
    })

    it('dry-run 不连接数据库并输出 up/down/baseline 计划', async () => {
        const up = await runMigrations({ migrations: syntheticMigrations, tableName: 't', dryRun: true })
        expect(up.executed).toBe(false)
        expect(up.migrations.map((item: any) => item.id)).toEqual(['001-a', '002-b'])
        expect(up.migrations[0].sql).toBe('SQL A')
        const down = await rollbackMigrations({ migrations: syntheticMigrations, tableName: 't', steps: 1, dryRun: true })
        expect(down.executed).toBe(false)
        expect(down.migrations).toEqual([{ id: '002-b', sql: 'DOWN B' }])
        const baseline = await baselineMigrations({ migrations: syntheticMigrations, tableName: 't', ids: ['001-a'], dryRun: true })
        expect(baseline.migrations).toEqual([{ id: '001-a', checksum: 'checksum-a' }])
    })

    it('up 逐迁移事务执行、记录校验和且幂等跳过已应用迁移', async () => {
        const { client, state } = createFakeClient({ applied: [] })
        const first = await runMigrations({ client, migrations: syntheticMigrations, tableName: 'migrations' })
        expect(first.executed).toBe(true)
        expect(first.applied).toEqual(['001-a', '002-b'])
        expect(first.skipped).toBe(0)
        expect(state.executedSql).toEqual(['SQL A', 'SQL B'])
        expect(state.applied.get('001-a')?.checksum).toBe('checksum-a')
        expect(state.queries.filter((q) => q.sql.trim() === 'BEGIN')).toHaveLength(2)
        expect(state.queries.filter((q) => q.sql.trim() === 'COMMIT')).toHaveLength(2)
        expect(state.queries.some((q) => q.sql.includes('pg_advisory_xact_lock'))).toBe(true)

        const second = await runMigrations({ client, migrations: syntheticMigrations, tableName: 'migrations' })
        expect(second.executed).toBe(false)
        expect(second.skipped).toBe(2)
        expect(state.executedSql).toEqual(['SQL A', 'SQL B'])

        const status = await getMigrationStatus({ client, migrations: syntheticMigrations, tableName: 'migrations' })
        expect(status.upToDate).toBe(true)
        expect(status.hasDrift).toBe(false)
        expect(status.entries.every((entry: any) => entry.status === 'applied')).toBe(true)
    })

    it('迁移失败时回滚事务且不记录已应用', async () => {
        const { client, state } = createFakeClient({ applied: [], failOn: (sql) => sql === 'SQL B' })
        await expect(runMigrations({ client, migrations: syntheticMigrations, tableName: 'migrations' })).rejects.toThrow(/迁移 002-b 执行失败/)
        expect(state.applied.has('001-a')).toBe(true)
        expect(state.applied.has('002-b')).toBe(false)
        expect(state.queries.some((q) => q.sql.trim() === 'ROLLBACK')).toBe(true)
    })

    it('检测校验和漂移与未知已应用迁移并 fail-closed', async () => {
        const drifted = createFakeClient({ applied: [{ id: '001-a', checksum: 'tampered' }] })
        await expect(runMigrations({ client: drifted.client, migrations: syntheticMigrations, tableName: 'migrations' })).rejects.toThrow(/校验和不匹配/)
        const driftStatus = await getMigrationStatus({ client: drifted.client, migrations: syntheticMigrations, tableName: 'migrations' })
        expect(driftStatus.hasDrift).toBe(true)
        expect(driftStatus.entries.find((entry: any) => entry.id === '001-a')?.status).toBe('drift')

        const unknown = createFakeClient({ applied: [{ id: '999-legacy', checksum: 'x' }] })
        await expect(runMigrations({ client: unknown.client, migrations: syntheticMigrations, tableName: 'migrations' })).rejects.toThrow(/未知的已应用迁移/)
        const unknownStatus = await getMigrationStatus({ client: unknown.client, migrations: syntheticMigrations, tableName: 'migrations' })
        expect(unknownStatus.hasDrift).toBe(true)
        expect(unknownStatus.entries.find((entry: any) => entry.id === '999-legacy')?.status).toBe('unknown')
    })

    it('status 在迁移表不存在时返回全部 pending 且不创建表', async () => {
        const { client, state } = createFakeClient({ tableExists: false })
        const status = await getMigrationStatus({ client, migrations: syntheticMigrations, tableName: 'migrations' })
        expect(status.upToDate).toBe(false)
        expect(status.entries.map((entry: any) => entry.status)).toEqual(['pending', 'pending'])
        expect(state.tableExists).toBe(false)
    })

    it('down 支持按步数与目标迁移逆序回滚，并校验步数上界', async () => {
        const { client, state } = createFakeClient({ applied: [
            { id: '001-a', checksum: 'checksum-a' },
            { id: '002-b', checksum: 'checksum-b' },
        ] })
        const one = await rollbackMigrations({ client, migrations: syntheticMigrations, tableName: 'migrations', steps: 1 })
        expect(one.rolledBack.map((item: any) => item.id)).toEqual(['002-b'])
        expect(state.executedSql).toEqual(['DOWN B'])
        expect(state.applied.has('001-a')).toBe(true)
        expect(state.applied.has('002-b')).toBe(false)

        const { client: client2, state: state2 } = createFakeClient({ applied: [
            { id: '001-a', checksum: 'checksum-a' },
            { id: '002-b', checksum: 'checksum-b' },
        ] })
        const toFirst = await rollbackMigrations({ client: client2, migrations: syntheticMigrations, tableName: 'migrations', targetId: '001-a' })
        expect(toFirst.rolledBack.map((item: any) => item.id)).toEqual(['002-b'])
        expect(state2.applied.size).toBe(1)

        await expect(rollbackMigrations({ client, migrations: syntheticMigrations, tableName: 'migrations', steps: 5 })).rejects.toThrow(/超过已应用迁移数/)
        await expect(rollbackMigrations({ client, migrations: syntheticMigrations, tableName: 'migrations', targetId: '999-none' })).rejects.toThrow(/回滚目标迁移不存在/)
    })

    it('baseline 仅登记已手工应用的迁移，不执行 SQL，重复登记幂等', async () => {
        const { client, state } = createFakeClient({ applied: [] })
        const baseline = await baselineMigrations({ client, migrations: syntheticMigrations, tableName: 'migrations', ids: ['001-a'] })
        expect(baseline.marked).toEqual(['001-a'])
        expect(state.executedSql).toEqual([])
        expect(state.applied.get('001-a')?.checksum).toBe('checksum-a')

        const again = await baselineMigrations({ client, migrations: syntheticMigrations, tableName: 'migrations', ids: ['001-a'] })
        expect(again.executed).toBe(false)
        expect(again.marked).toEqual([])

        await expect(baselineMigrations({ client, migrations: syntheticMigrations, tableName: 'migrations', ids: [] })).rejects.toThrow(/至少指定一个/)
        await expect(baselineMigrations({ client, migrations: syntheticMigrations, tableName: 'migrations', ids: ['404'] })).rejects.toThrow(/未知的迁移 id/)
    })

    it('CLI 参数解析支持分隔符、拒绝未知参数且不回显敏感值', () => {
        expect(parseCliArgs(['up', '--dry-run', '--'])).toMatchObject({ command: 'up', flags: { dryRun: true } })
        expect(parseCliArgs(['down', '--steps=2', '--yes'])).toMatchObject({ command: 'down', flags: { steps: '2', yes: true } })
        expect(parseCliArgs(['baseline', '001-a', '--ids=001-b']).flags.ids).toEqual(['001-b'])
        expect(() => parseCliArgs(['up', '--unknown'])).toThrow(/不支持的参数：--unknown/)
        try {
            parseCliArgs(['up', '--database_url=postgres://user:topsecret@localhost/db'])
        } catch (error: any) {
            expect(error.message).toContain('--database_url')
            expect(error.message).not.toContain('topsecret')
        }
    })
})
