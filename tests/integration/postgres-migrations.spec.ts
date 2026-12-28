// @vitest-environment node

import { randomBytes, randomUUID } from 'node:crypto'
import { Client } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
    getMigrationStatus,
    loadMigrations,
    resolveMigrationTable,
    rollbackMigrations,
    runMigrations,
} from '../../scripts/migrations/migrate.mjs'

const databaseUrl = process.env.TEST_POSTGRES_URL || ''
const describePostgres = databaseUrl ? describe : describe.skip
const tableName = resolveMigrationTable({})

/**
 * CI Postgres 真实集成测试：仅在 TEST_POSTGRES_URL 提供时运行（本地 pnpm test 自动跳过）。
 * 当前迁移链从 001-t1-better-auth 开始且假设既有 afdian_user 表；测试在独立 schema 中
 * 创建最小 T1 前遗留表基线后执行真实迁移，验证数据迁移、约束、幂等状态与 down 回滚。
 * 本地复现：启动本地 Postgres 后执行
 * `TEST_POSTGRES_URL=postgresql://afdian:<local-password>@127.0.0.1:5432/afdian_test pnpm exec vitest run tests/integration/postgres-migrations.spec.ts`
 */
describePostgres('PostgreSQL 迁移真实集成（CI service）', () => {
    let client: Client
    let schema: string
    let migrations: Awaited<ReturnType<typeof loadMigrations>>
    const ids = {
        admin: randomUUID(),
        user: randomUUID(),
        oauth: randomUUID(),
    }

    beforeAll(async () => {
        migrations = await loadMigrations()
        schema = `afdian_ci_${randomBytes(4).toString('hex')}`
        client = new Client({ connectionString: databaseUrl })
        await client.connect()
        await client.query(`CREATE SCHEMA "${schema}"`)
        await client.query(`SET search_path TO "${schema}", public`)
        await client.query(`
            CREATE TABLE afdian_user (
                id uuid PRIMARY KEY,
                username varchar(255) NOT NULL UNIQUE,
                password varchar(255) NOT NULL,
                nickname varchar(255),
                email varchar(255),
                email_verified boolean DEFAULT false,
                role varchar(50) NOT NULL DEFAULT 'USER',
                initial_password boolean DEFAULT false,
                initial_email boolean DEFAULT false,
                auth_0_id varchar(255),
                oauth_id varchar(255)
            )
        `)
        await client.query(`
            INSERT INTO afdian_user (id, username, password, nickname, email, email_verified, role, initial_password, initial_email)
            VALUES
                ($1, 'legacy_admin', 'hashed-admin', NULL, 'admin@example.com', false, 'ADMIN', false, false),
                ($2, 'legacy_user', 'hashed-user', 'Existing', 'user@example.com', true, 'USER', false, false),
                ($3, 'legacy_oauth', 'placeholder-hash', '', 'oauth@example.com', true, 'USER', true, true)
        `, [ids.admin, ids.user, ids.oauth])
        await client.query(`UPDATE afdian_user SET auth_0_id = 'auth0|legacy' WHERE id = $1`, [ids.oauth])
    })

    afterAll(async () => {
        if (!client) {
            return
        }
        await client.query('SET search_path TO public').catch(() => undefined)
        await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => undefined)
        await client.end().catch(() => undefined)
    })

    async function listTables() {
        const result = await client.query(
            `SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name`,
            [schema],
        )
        return result.rows.map((row) => row.table_name as string)
    }

    async function listUserColumns() {
        const result = await client.query(
            `SELECT column_name, is_nullable, column_default FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'afdian_user'`,
            [schema],
        )
        return new Map(result.rows.map((row) => [row.column_name as string, row]))
    }

    it('在遗留基线 schema 上应用 001 迁移并迁移数据、创建 better-auth 表', async () => {
        const first = await runMigrations({ client, migrations, tableName })
        expect(first.executed).toBe(true)
        expect(first.applied).toEqual(['001-t1-better-auth'])

        const tables = await listTables()
        expect(tables).toEqual(expect.arrayContaining([
            'afdian_user',
            'afdian_account',
            'afdian_session',
            'afdian_verification',
            'afdian_audit_log',
            'afdian_schema_migrations',
        ]))

        const columns = await listUserColumns()
        for (const name of ['image', 'banned', 'ban_reason', 'ban_expires']) {
            expect(columns.has(name), `缺少列 ${name}`).toBe(true)
        }
        expect(columns.get('password')?.is_nullable).toBe('YES')
        expect(String(columns.get('id')?.column_default || '')).toContain('gen_random_uuid')

        const users = await client.query(
            `SELECT id, nickname, email_verified, banned FROM afdian_user ORDER BY username`,
        )
        expect(users.rows).toEqual([
            { id: ids.admin, nickname: 'legacy_admin', email_verified: true, banned: false },
            { id: ids.oauth, nickname: 'legacy_oauth', email_verified: true, banned: false },
            { id: ids.user, nickname: 'Existing', email_verified: true, banned: false },
        ])

        const accounts = await client.query(
            `SELECT u.username, a.user_id, a.provider_id, a.account_id, a.password
             FROM afdian_account a JOIN afdian_user u ON u.id = a.user_id
             ORDER BY u.username`,
        )
        expect(accounts.rows).toEqual([
            { username: 'legacy_admin', user_id: ids.admin, provider_id: 'credential', account_id: ids.admin, password: 'hashed-admin' },
            { username: 'legacy_user', user_id: ids.user, provider_id: 'credential', account_id: ids.user, password: 'hashed-user' },
        ])
        // OAuth/Auth0 初始占位密码不应迁移为 credential account
        expect(accounts.rows.some((row) => row.user_id === ids.oauth)).toBe(false)
    })

    it('重复执行幂等且状态报告为已应用、无漂移', async () => {
        const second = await runMigrations({ client, migrations, tableName })
        expect(second.executed).toBe(false)
        expect(second.applied).toEqual([])
        expect(second.skipped).toBeGreaterThanOrEqual(1)

        const status = await getMigrationStatus({ client, migrations, tableName, allowMissing: true })
        expect(status.upToDate).toBe(true)
        expect(status.hasDrift).toBe(false)
        expect(status.entries.find((entry) => entry.id === '001-t1-better-auth')?.status).toBe('applied')

        const rows = await client.query(`SELECT id, checksum, execution_ms FROM "${tableName}"`)
        expect(rows.rows).toHaveLength(1)
        expect(rows.rows[0]).toMatchObject({
            id: '001-t1-better-auth',
            checksum: migrations.find((migration) => migration.id === '001-t1-better-auth')?.checksum,
        })
        expect(Number(rows.rows[0]?.execution_ms)).toBeGreaterThanOrEqual(0)
    })

    it('真实 Postgres 约束生效：账号唯一、会话外键与 token 唯一、审计 jsonb 可写', async () => {
        await expect(client.query(
            `INSERT INTO afdian_account (user_id, provider_id, account_id) VALUES ($1, 'credential', $2)`,
            [ids.admin, ids.admin],
        )).rejects.toMatchObject({ code: '23505' })

        const sessionToken = 'ci-session-token'
        await client.query(
            `INSERT INTO afdian_session (user_id, token, expires_at) VALUES ($1, $2, now() + interval '1 hour')`,
            [ids.user, sessionToken],
        )
        await expect(client.query(
            `INSERT INTO afdian_session (user_id, token, expires_at) VALUES ($1, $2, now() + interval '1 hour')`,
            [ids.user, sessionToken],
        )).rejects.toMatchObject({ code: '23505' })
        await expect(client.query(
            `INSERT INTO afdian_session (user_id, token, expires_at) VALUES ($1, 'invalid-user-token', now() + interval '1 hour')`,
            [randomUUID()],
        )).rejects.toMatchObject({ code: '23503' })

        await client.query(
            `INSERT INTO afdian_audit_log (actor_id, action, metadata) VALUES ($1, 'ci.audit', $2::jsonb)`,
            [ids.admin, JSON.stringify({ planId: 'plan-1' })],
        )
        const audit = await client.query(`SELECT action, metadata, metadata->>'planId' AS plan_id FROM afdian_audit_log`)
        expect(audit.rows).toEqual([{ action: 'ci.audit', metadata: { planId: 'plan-1' }, plan_id: 'plan-1' }])
    })

    it('down 回滚移除 001 新表/列并保留遗留用户数据', async () => {
        const rolled = await rollbackMigrations({ client, migrations, tableName, steps: 1 })
        expect(rolled.executed).toBe(true)
        expect(rolled.rolledBack.map((item) => item.id)).toEqual(['001-t1-better-auth'])

        const tables = await listTables()
        expect(tables).not.toContain('afdian_account')
        expect(tables).not.toContain('afdian_session')
        expect(tables).not.toContain('afdian_verification')
        expect(tables).not.toContain('afdian_audit_log')
        expect(tables).toContain('afdian_user')

        const columns = await listUserColumns()
        for (const name of ['image', 'banned', 'ban_reason', 'ban_expires']) {
            expect(columns.has(name), `回滚后仍存在列 ${name}`).toBe(false)
        }
        const users = await client.query(`SELECT count(*)::int AS count FROM afdian_user`)
        expect(users.rows[0]?.count).toBe(3)
        const records = await client.query(`SELECT count(*)::int AS count FROM "${tableName}"`)
        expect(records.rows[0]?.count).toBe(0)
    })
})
