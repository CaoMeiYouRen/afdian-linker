#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from 'pg'
import { MIGRATIONS } from './versions.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * @typedef {object} MigrationRunOptions
 * @property {any} [client]
 * @property {string} [databaseUrl]
 * @property {any[]} [migrations]
 * @property {string} [tableName]
 * @property {boolean} [dryRun]
 * @property {boolean} [allowMissing]
 * @property {number|string} [steps]
 * @property {string} [targetId]
 * @property {string[]} [ids]
 */

export function resolveMigrationTable(env = process.env) {
    const prefix = env.ENTITY_PREFIX || 'afdian_'
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(prefix)) {
        throw new Error(`ENTITY_PREFIX 不合法：${prefix}`)
    }
    return `${prefix}schema_migrations`
}

export async function loadMigrations(registry = MIGRATIONS, baseDir = __dirname) {
    const ids = new Set()
    const migrations = []
    for (const entry of registry) {
        if (!entry?.id || ids.has(entry.id)) {
            throw new Error(`迁移 id 缺失或重复：${entry?.id}`)
        }
        ids.add(entry.id)
        if (typeof entry.sqlFile !== 'string' || !entry.sqlFile || typeof entry.downSql !== 'string' || !entry.downSql.trim()) {
            throw new Error(`迁移 ${entry.id} 缺少 sqlFile 或 downSql`)
        }
        const sql = await readFile(path.join(baseDir, entry.sqlFile), 'utf8')
        migrations.push({
            ...entry,
            sql,
            checksum: createHash('sha256').update(sql).digest('hex'),
        })
    }
    migrations.sort((a, b) => a.id.localeCompare(b.id))
    return migrations
}

function isMissingTableError(error) {
    return error?.code === '42P01'
}

async function queryRows(client, sql, params) {
    const result = await client.query(sql, params)
    return Array.isArray(result?.rows) ? result.rows : []
}

async function ensureMigrationsTable(client, table) {
    await client.query(`CREATE TABLE IF NOT EXISTS "${table}" (
    id text PRIMARY KEY,
    checksum text NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT now(),
    execution_ms integer NOT NULL DEFAULT 0
)`)
}

async function getAppliedRows(client, table, { allowMissing = false } = {}) {
    try {
        return await queryRows(client, `SELECT id, checksum, applied_at, execution_ms FROM "${table}" ORDER BY id ASC`)
    } catch (error) {
        if (allowMissing && isMissingTableError(error)) {
            return []
        }
        throw error
    }
}

function validateAppliedRows(appliedRows, migrations) {
    const known = new Map(migrations.map((migration) => [migration.id, migration]))
    const drifted = []
    const unknown = []
    for (const row of appliedRows) {
        const migration = known.get(row.id)
        if (!migration) {
            unknown.push(row.id)
        } else if (row.checksum !== migration.checksum) {
            drifted.push(row.id)
        }
    }
    if (unknown.length) {
        throw new Error(`数据库存在未知的已应用迁移：${unknown.join(', ')}`)
    }
    if (drifted.length) {
        throw new Error(`已应用迁移的 SQL 校验和不匹配（请勿修改已发布迁移）：${drifted.join(', ')}`)
    }
}

async function withClient({ client, databaseUrl }, callback) {
    if (client) {
        return callback(client)
    }
    if (!databaseUrl) {
        throw new Error('缺少 DATABASE_URL；可使用 --dry-run 查看计划或通过环境变量提供数据库连接串')
    }
    const ownClient = new Client({ connectionString: databaseUrl })
    await ownClient.connect()
    try {
        return await callback(ownClient)
    } finally {
        await ownClient.end().catch(() => undefined)
    }
}

/** @param {MigrationRunOptions} [options] */
export async function getMigrationStatus({ client, databaseUrl, migrations, tableName, allowMissing = true } = {}) {
    const resolvedMigrations = migrations || await loadMigrations()
    const table = tableName || resolveMigrationTable()
    return withClient({ client, databaseUrl }, async (db) => {
        const appliedRows = await getAppliedRows(db, table, { allowMissing })
        const appliedMap = new Map(appliedRows.map((row) => [row.id, row]))
        const entries = resolvedMigrations.map((migration) => {
            const row = appliedMap.get(migration.id)
            if (!row) {
                return { id: migration.id, description: migration.description, status: 'pending' }
            }
            return {
                id: migration.id,
                description: migration.description,
                status: row.checksum === migration.checksum ? 'applied' : 'drift',
                appliedAt: row.applied_at,
                checksum: row.checksum,
                expectedChecksum: migration.checksum,
            }
        })
        const knownIds = new Set(resolvedMigrations.map((migration) => migration.id))
        for (const row of appliedRows) {
            if (!knownIds.has(row.id)) {
                entries.push({ id: row.id, status: 'unknown', appliedAt: row.applied_at, checksum: row.checksum })
            }
        }
        return {
            table,
            entries,
            appliedRows,
            upToDate: entries.every((entry) => entry.status === 'applied'),
            hasDrift: entries.some((entry) => entry.status === 'drift' || entry.status === 'unknown'),
        }
    })
}

/** @param {MigrationRunOptions} [options] */
export async function runMigrations({ client, databaseUrl, migrations, tableName, dryRun = false } = {}) {
    const resolvedMigrations = migrations || await loadMigrations()
    const table = tableName || resolveMigrationTable()
    if (dryRun) {
        return {
            executed: false,
            table,
            migrations: resolvedMigrations.map((migration) => ({ id: migration.id, sql: migration.sql })),
        }
    }
    return withClient({ client, databaseUrl }, async (db) => {
        await ensureMigrationsTable(db, table)
        const appliedRows = await getAppliedRows(db, table)
        validateAppliedRows(appliedRows, resolvedMigrations)
        const appliedIds = new Set(appliedRows.map((row) => row.id))
        const applied = []
        for (const migration of resolvedMigrations) {
            if (appliedIds.has(migration.id)) {
                continue
            }
            const startedAt = Date.now()
            await db.query('BEGIN')
            try {
                await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [table])
                const existing = await queryRows(db, `SELECT checksum FROM "${table}" WHERE id = $1`, [migration.id])
                let didApply = false
                if (existing.length === 0) {
                    await db.query(migration.sql)
                    await db.query(
                        `INSERT INTO "${table}" (id, checksum, execution_ms) VALUES ($1, $2, $3)`,
                        [migration.id, migration.checksum, Date.now() - startedAt],
                    )
                    didApply = true
                } else if (existing[0].checksum !== migration.checksum) {
                    throw new Error('并发应用时检测到校验和不匹配')
                }
                await db.query('COMMIT')
                if (didApply) {
                    applied.push(migration.id)
                }
            } catch (error) {
                await db.query('ROLLBACK').catch(() => undefined)
                throw new Error(`迁移 ${migration.id} 执行失败：${error?.message || error}`)
            }
        }
        return { executed: applied.length > 0, table, applied, skipped: resolvedMigrations.length - applied.length }
    })
}

/** @param {MigrationRunOptions} [options] */
export async function rollbackMigrations({ client, databaseUrl, migrations, tableName, steps = 1, targetId, dryRun = false } = {}) {
    const resolvedMigrations = migrations || await loadMigrations()
    const table = tableName || resolveMigrationTable()
    const byId = new Map(resolvedMigrations.map((migration) => [migration.id, migration]))
    const chooseRollback = (appliedIds) => {
        if (targetId) {
            if (!byId.has(targetId)) {
                throw new Error(`回滚目标迁移不存在：${targetId}`)
            }
            if (!appliedIds.includes(targetId)) {
                throw new Error(`回滚目标迁移未应用：${targetId}`)
            }
            return appliedIds.filter((id) => id.localeCompare(targetId) > 0).reverse()
        }
        const count = Number(steps)
        if (!Number.isInteger(count) || count < 1) {
            throw new Error(`回滚步数必须为正整数：${steps}`)
        }
        if (count > appliedIds.length) {
            throw new Error(`回滚步数 ${count} 超过已应用迁移数 ${appliedIds.length}`)
        }
        return appliedIds.slice(-count).reverse()
    }
    if (dryRun) {
        const selected = chooseRollback(resolvedMigrations.map((migration) => migration.id))
        return {
            executed: false,
            table,
            migrations: selected.map((id) => ({ id, sql: byId.get(id).downSql })),
        }
    }
    return withClient({ client, databaseUrl }, async (db) => {
        await ensureMigrationsTable(db, table)
        const appliedRows = await getAppliedRows(db, table)
        validateAppliedRows(appliedRows, resolvedMigrations)
        const appliedIds = appliedRows.map((row) => row.id)
        const selected = chooseRollback(appliedIds)
        const rolledBack = []
        for (const id of selected) {
            const migration = byId.get(id)
            if (!migration) {
                continue
            }
            const startedAt = Date.now()
            await db.query('BEGIN')
            try {
                await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [table])
                const existing = await queryRows(db, `SELECT checksum FROM "${table}" WHERE id = $1`, [id])
                if (existing.length) {
                    if (existing[0].checksum !== migration.checksum) {
                        throw new Error('回滚时检测到校验和不匹配')
                    }
                    await db.query(migration.downSql)
                    await db.query(`DELETE FROM "${table}" WHERE id = $1`, [id])
                    rolledBack.push({ id, executionMs: Date.now() - startedAt })
                }
                await db.query('COMMIT')
            } catch (error) {
                await db.query('ROLLBACK').catch(() => undefined)
                throw new Error(`回滚 ${id} 失败：${error?.message || error}`)
            }
        }
        return { executed: rolledBack.length > 0, table, rolledBack }
    })
}

/** @param {MigrationRunOptions} [options] */
export async function baselineMigrations({ client, databaseUrl, migrations, tableName, ids = /** @type {string[]} */ ([]), dryRun = false } = {}) {
    const resolvedMigrations = migrations || await loadMigrations()
    const table = tableName || resolveMigrationTable()
    const byId = new Map(resolvedMigrations.map((migration) => [migration.id, migration]))
    if (!ids.length) {
        throw new Error('baseline 需要至少指定一个迁移 id')
    }
    for (const id of ids) {
        if (!byId.has(id)) {
            throw new Error(`未知的迁移 id：${id}`)
        }
    }
    if (dryRun) {
        return {
            executed: false,
            table,
            migrations: ids.map((id) => ({ id, checksum: byId.get(id).checksum })),
        }
    }
    return withClient({ client, databaseUrl }, async (db) => {
        await ensureMigrationsTable(db, table)
        const appliedRows = await getAppliedRows(db, table)
        validateAppliedRows(appliedRows, resolvedMigrations)
        const appliedMap = new Map(appliedRows.map((row) => [row.id, row]))
        const marked = []
        await db.query('BEGIN')
        try {
            await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [table])
            for (const id of ids) {
                const migration = byId.get(id)
                const existing = appliedMap.get(id)
                if (existing) {
                    if (existing.checksum !== migration.checksum) {
                        throw new Error(`迁移 ${id} 已存在但校验和不匹配`)
                    }
                    continue
                }
                await db.query(
                    `INSERT INTO "${table}" (id, checksum, execution_ms) VALUES ($1, $2, 0)`,
                    [id, migration.checksum],
                )
                marked.push(id)
            }
            await db.query('COMMIT')
        } catch (error) {
            await db.query('ROLLBACK').catch(() => undefined)
            throw error
        }
        return { executed: marked.length > 0, table, marked }
    })
}

export function parseCliArgs(argv) {
    const flags = { dryRun: false, yes: false, steps: undefined, to: undefined, ids: undefined }
    const positionals = []
    for (const arg of argv) {
        if (arg === '--') {
            continue
        }
        if (arg === '--dry-run') {
            flags.dryRun = true
        } else if (arg === '--yes') {
            flags.yes = true
        } else if (arg.startsWith('--steps=')) {
            flags.steps = arg.slice('--steps='.length)
        } else if (arg.startsWith('--to=')) {
            flags.to = arg.slice('--to='.length)
        } else if (arg.startsWith('--ids=')) {
            flags.ids = arg.slice('--ids='.length).split(',').map((value) => value.trim()).filter(Boolean)
        } else if (arg.startsWith('--')) {
            throw new Error(`不支持的参数：${arg.split('=', 1)[0]}`)
        } else {
            positionals.push(arg)
        }
    }
    return { command: positionals[0], positionals: positionals.slice(1), flags }
}

function printStatus(status) {
    process.stdout.write(`迁移表：${status.table}\n`)
    for (const entry of status.entries) {
        process.stdout.write(`- ${entry.id}: ${entry.status}${entry.appliedAt ? ` (${entry.appliedAt})` : ''}\n`)
    }
    if (status.upToDate) {
        process.stdout.write('数据库迁移已是最新\n')
    } else if (status.hasDrift) {
        process.stdout.write('检测到校验和漂移或未知迁移\n')
    } else {
        process.stdout.write('存在待应用迁移\n')
    }
}

export async function runCli(argv = process.argv.slice(2)) {
    const { command, positionals, flags } = parseCliArgs(argv)
    const databaseUrl = process.env.DATABASE_URL
    const migrations = await loadMigrations()
    const tableName = resolveMigrationTable()
    if (!command || !['status', 'up', 'down', 'baseline'].includes(command)) {
        throw new Error('用法：migrate.mjs <status|up|down|baseline> [--dry-run] [--yes] [--steps=1] [--to=<id>] [--ids=a,b|id...]（数据库连接串请通过 DATABASE_URL 环境变量提供）')
    }
    if (command === 'status') {
        const status = await getMigrationStatus({ databaseUrl, migrations, tableName, allowMissing: true })
        printStatus(status)
        if (status.hasDrift) {
            throw new Error('迁移状态检测到校验和漂移或未知迁移')
        }
        return
    }
    if (flags.dryRun) {
        if (command === 'up') {
            const result = await runMigrations({ migrations, tableName, dryRun: true })
            for (const migration of result.migrations) {
                process.stdout.write(`-- migration: ${migration.id}\n${migration.sql.trim()}\n\n`)
            }
            return
        }
        if (command === 'down') {
            const result = await rollbackMigrations({ migrations, tableName, dryRun: true, steps: flags.steps || 1, targetId: flags.to })
            for (const migration of result.migrations) {
                process.stdout.write(`-- rollback: ${migration.id}\n${migration.sql.trim()}\n\n`)
            }
            return
        }
        if (command === 'baseline') {
            const ids = flags.ids || positionals
            const result = await baselineMigrations({ migrations, tableName, ids, dryRun: true })
            process.stdout.write(`-- baseline（仅登记，不执行 SQL）：${result.migrations.map((m) => `${m.id} ${m.checksum}`).join(', ')}\n`)
            return
        }
    }
    if (!flags.yes) {
        throw new Error(`${command} 会修改数据库，请先确认已备份并传入 --yes（可先用 --dry-run 查看计划）`)
    }
    if (command === 'up') {
        const result = await runMigrations({ databaseUrl, migrations, tableName })
        process.stdout.write(`迁移完成：${result.applied.join(', ') || '无待应用迁移'}\n`)
        return
    }
    if (command === 'down') {
        const result = await rollbackMigrations({ databaseUrl, migrations, tableName, steps: flags.steps || 1, targetId: flags.to })
        process.stdout.write(`回滚完成：${result.rolledBack.map((item) => item.id).join(', ') || '无回滚项'}\n`)
        return
    }
    if (command === 'baseline') {
        const ids = flags.ids || positionals
        const result = await baselineMigrations({ databaseUrl, migrations, tableName, ids })
        process.stdout.write(`已登记 baseline：${result.marked.join(', ') || '无新增登记'}\n`)
    }
}

function redactSecrets(text) {
    return String(text)
        .replace(/(postgres(?:ql)?:\/\/[^:\s/@]*:)([^@\s/]+)(@)/gi, '$1<redacted>$3')
        .replace(/(password=)([^&\s]+)/gi, '$1<redacted>')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    runCli().catch((error) => {
        process.stderr.write(`${redactSecrets(error?.message || error)}\n`)
        process.exit(1)
    })
}
