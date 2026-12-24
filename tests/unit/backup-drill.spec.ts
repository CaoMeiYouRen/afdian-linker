// @vitest-environment node

import { existsSync, unlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
    assertSafeDatabaseUrl,
    buildBackupCommand,
    buildDrillPlan,
    buildRestoreCommand,
    buildVerifyCommand,
    parseDatabaseUrl,
    redactDatabaseUrl,
    runBackupDrill,
} from '../../scripts/migrations/backup-drill.mjs'

const LOCAL_SOURCE = 'postgres://backup_user:s3cret-pass@localhost:5432/afdian'
const LOCAL_TARGET = 'postgres://restore_user:other-pass@localhost:5432/afdian_drill'

function makeTempSqlPath(name: string) {
    return path.join(os.tmpdir(), `afdian-${name}-${process.pid}-${Date.now()}.sql`)
}

function cleanup(filePath: string) {
    if (!filePath || !existsSync(filePath)) {
        return
    }
    try {
        unlinkSync(filePath)
    } catch {
        // 忽略清理失败
    }
}

describe('数据库备份/恢复/校验演练命令封装', () => {
    it('解析并校验 postgres URL，拒绝不合法协议/缺失数据库', () => {
        expect(parseDatabaseUrl(LOCAL_SOURCE)).toMatchObject({
            host: 'localhost',
            port: '5432',
            username: 'backup_user',
            password: 's3cret-pass',
            database: 'afdian',
        })
        expect(parseDatabaseUrl('postgresql://u:p@127.0.0.1/db?sslmode=require')).toMatchObject({
            host: '127.0.0.1',
            port: '5432',
            database: 'db',
            sslMode: 'require',
        })
        expect(() => parseDatabaseUrl('')).toThrow(/缺少数据库连接 URL/)
        expect(() => parseDatabaseUrl('mysql://u:p@localhost/db')).toThrow(/仅支持 postgres/)
        expect(() => parseDatabaseUrl('not-a-url')).toThrow(/格式不合法/)
        expect(() => parseDatabaseUrl('postgres://localhost')).toThrow(/主机与数据库名/)
    })

    it('脱敏输出不包含密码', () => {
        const redacted = redactDatabaseUrl(LOCAL_SOURCE)
        expect(redacted).toBe('localhost:5432/afdian (backup_user@)')
        expect(redacted).not.toContain('s3cret-pass')
    })

    it('默认只允许 loopback，远端需显式 allowRemote', () => {
        expect(assertSafeDatabaseUrl(LOCAL_SOURCE).host).toBe('localhost')
        expect(assertSafeDatabaseUrl('postgres://u:p@127.0.0.1:5432/db').host).toBe('127.0.0.1')
        expect(assertSafeDatabaseUrl('postgres://u:p@[::1]:5432/db').host).toBe('[::1]')
        expect(() => assertSafeDatabaseUrl('postgres://u:p@db.example.com:5432/app')).toThrow(/默认只允许 loopback/)
        expect(assertSafeDatabaseUrl('postgres://u:p@db.example.com:5432/app', { allowRemote: true }).host).toBe('db.example.com')
    })

    it('构造 pg_dump/psql 命令时密码只走环境变量', () => {
        const backup = buildBackupCommand({ databaseUrl: LOCAL_SOURCE, outputPath: '/tmp/backup.sql' })
        expect(backup.command).toBe('pg_dump')
        expect(backup.args).toEqual([
            '--format=plain', '--no-owner', '--no-privileges', '--file', '/tmp/backup.sql',
            '--host', 'localhost', '--port', '5432', '--dbname', 'afdian', '--username', 'backup_user',
        ])
        expect(backup.env).toEqual({ PGPASSWORD: 's3cret-pass' })
        expect(backup.display).not.toContain('s3cret-pass')
        expect(backup.display).toContain('PGPASSWORD=<redacted>')

        const restore = buildRestoreCommand({ databaseUrl: LOCAL_TARGET, inputPath: '/tmp/backup.sql' })
        expect(restore.command).toBe('psql')
        expect(restore.args).toContain('--set=ON_ERROR_STOP=1')
        expect(restore.args).toContain('/tmp/backup.sql')
        expect(restore.env).toEqual({ PGPASSWORD: 'other-pass' })
        expect(restore.display).not.toContain('other-pass')

        const verify = buildVerifyCommand({ databaseUrl: LOCAL_TARGET })
        expect(verify.args).toEqual(expect.arrayContaining(['--command', 'SELECT 1']))
        expect(verify.env).toEqual({ PGPASSWORD: 'other-pass' })
        expect(buildBackupCommand({ databaseUrl: LOCAL_SOURCE, outputPath: '/tmp/x.sql' }).env.PGPASSWORD).toBe('s3cret-pass')
        expect(buildRestoreCommand({ databaseUrl: 'postgres://u@localhost/db', inputPath: '/tmp/x.sql' }).env).toEqual({})
    })

    it('源与目标库相同会被拒绝，drill 计划按 backup→restore→verify 生成且 dry-run 不执行', () => {
        expect(() => buildDrillPlan({ sourceDatabaseUrl: LOCAL_SOURCE, targetDatabaseUrl: LOCAL_SOURCE })).toThrow(/不能与源数据库相同/)
        const spawnImpl = vi.fn()
        const result = runBackupDrill({
            sourceDatabaseUrl: LOCAL_SOURCE,
            targetDatabaseUrl: LOCAL_TARGET,
            outputPath: '/tmp/afdian-drill.sql',
            dryRun: true,
            spawnImpl,
        })
        expect(result.executed).toBe(false)
        expect(result.plan.steps.map((step: any) => step.name)).toEqual(['backup', 'restore', 'verify'])
        expect(result.plan.steps.every((step: any) => !step.display.includes('s3cret-pass') && !step.display.includes('other-pass'))).toBe(true)
        expect(spawnImpl).not.toHaveBeenCalled()
    })

    it('真实演练需要 --yes 与输出路径，并按顺序执行三步', () => {
        const outputPath = makeTempSqlPath('drill-ok')
        try {
            expect(() => runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                outputPath,
                spawnImpl: vi.fn(),
            })).toThrow(/需确认识别 --yes|需确认目标为空库并传入 --yes/)

            expect(() => runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                yes: true,
                spawnImpl: vi.fn(),
            })).toThrow(/需要 --output/)

            const calls: Array<{ command: string, args: string[], env: Record<string, string> }> = []
            const spawnImpl = vi.fn((command: string, args: string[], options: { env: Record<string, string> }) => {
                calls.push({ command, args, env: options.env })
                if (command === 'pg_dump') {
                    writeFileSync(outputPath, '-- backup content\n')
                }
                return { status: 0, stdout: '', stderr: '' }
            })
            const result = runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                outputPath,
                yes: true,
                spawnImpl,
            })
            expect(result.executed).toBe(true)
            expect(calls.map((call) => call.command)).toEqual(['pg_dump', 'psql', 'psql'])
            expect(calls[0]?.env.PGPASSWORD).toBe('s3cret-pass')
            expect(calls[1]?.env.PGPASSWORD).toBe('other-pass')
            expect(calls[1]?.args).toContain(outputPath)
            expect(calls[2]?.args).toEqual(expect.arrayContaining(['--command', 'SELECT 1']))
        } finally {
            cleanup(outputPath)
        }
    })

    it('命令失败/备份缺失/空备份文件时中止且不泄露密码', () => {
        const missingPath = makeTempSqlPath('missing')
        cleanup(missingPath)
        expect(() => runBackupDrill({
            sourceDatabaseUrl: LOCAL_SOURCE,
            targetDatabaseUrl: LOCAL_TARGET,
            outputPath: missingPath,
            yes: true,
            spawnImpl: vi.fn(() => ({ status: 0, stdout: '', stderr: '' })),
        })).toThrow(/备份文件未生成/)

        const emptyPath = makeTempSqlPath('empty')
        try {
            writeFileSync(emptyPath, '')
            expect(() => runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                outputPath: emptyPath,
                yes: true,
                spawnImpl: vi.fn(() => ({ status: 0, stdout: '', stderr: '' })),
            })).toThrow(/备份文件为空/)
        } finally {
            cleanup(emptyPath)
        }

        try {
            expect(() => runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                outputPath: makeTempSqlPath('fail'),
                yes: true,
                spawnImpl: vi.fn(() => ({ status: 1, stdout: '', stderr: 'bad' })),
            })).toThrow(/backup 执行失败/)
            try {
                runBackupDrill({
                    sourceDatabaseUrl: LOCAL_SOURCE,
                    targetDatabaseUrl: LOCAL_TARGET,
                    outputPath: makeTempSqlPath('fail2'),
                    yes: true,
                    spawnImpl: vi.fn(() => ({ error: new Error('spawn failed'), status: null })),
                })
            } catch (error: any) {
                expect(error.message).toContain('backup 执行失败')
                expect(error.message).not.toContain('s3cret-pass')
            }
        } finally {
            // 无需清理不存在的输出
        }
    })
})
