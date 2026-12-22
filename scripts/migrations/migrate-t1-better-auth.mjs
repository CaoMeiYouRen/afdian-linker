#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { Client } from 'pg'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const migrationPath = path.join(__dirname, '2026-12-22-t1-better-auth.sql')

export async function loadMigrationSql() {
    return await readFile(migrationPath, 'utf8')
}

export function getRollbackSql() {
    return `
DROP TABLE IF EXISTS afdian_audit_log;
DROP TABLE IF EXISTS afdian_verification;
DROP TABLE IF EXISTS afdian_session;
DROP TABLE IF EXISTS afdian_account;
ALTER TABLE afdian_user DROP COLUMN IF EXISTS image;
ALTER TABLE afdian_user DROP COLUMN IF EXISTS banned;
ALTER TABLE afdian_user DROP COLUMN IF EXISTS ban_reason;
ALTER TABLE afdian_user DROP COLUMN IF EXISTS ban_expires;
`.trim()
}

export async function runMigration({ databaseUrl = process.env.DATABASE_URL, dryRun = false, rollback = false, client } = {}) {
    const sql = rollback ? getRollbackSql() : await loadMigrationSql()
    if (dryRun) {
        return { sql, executed: false }
    }
    if (!databaseUrl && !client) {
        throw new Error('缺少 DATABASE_URL；可使用 --dry-run 只输出 SQL')
    }
    const ownClient = !client
    const db = client || new Client({ connectionString: databaseUrl })
    if (ownClient) {
        await db.connect()
    }
    try {
        await db.query('BEGIN')
        await db.query(sql)
        await db.query('COMMIT')
        return { sql, executed: true }
    } catch (error) {
        await db.query('ROLLBACK').catch(() => undefined)
        throw error
    } finally {
        if (ownClient) {
            await db.end()
        }
    }
}

async function main(argv = process.argv.slice(2)) {
    const dryRun = argv.includes('--dry-run')
    const rollback = argv.includes('--rollback')
    if (rollback && !dryRun && !argv.includes('--yes')) {
        throw new Error('--rollback 会删除认证/审计表并丢失会话，需同时传入 --yes 且先确认数据库已备份')
    }
    const result = await runMigration({ dryRun, rollback })
    if (dryRun) {
        process.stdout.write(`${result.sql}\n`)
        return
    }
    console.info(rollback ? 'T1 better-auth 回滚 SQL 已应用（旧 user.password 列保留）' : 'T1 better-auth 迁移已应用')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main().catch((error) => {
        console.error(error?.message || error)
        process.exit(1)
    })
}
