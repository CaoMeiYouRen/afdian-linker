// @vitest-environment node

import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmdirSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import {
    assertSafeDatabaseUrl,
    buildBackupCommand,
    buildDrillPlan,
    buildRestoreCommand,
    buildVerifyCommand,
    parseDatabaseUrl,
    redactDatabaseUrl,
    redactSecrets,
    runBackupDrill,
} from '../../scripts/migrations/backup-drill.mjs'

const LOCAL_SOURCE = 'postgres://backup_user:s3cret-pass@localhost:5432/afdian'
const LOCAL_TARGET = 'postgres://restore_user:other-pass@localhost:5432/afdian_drill'
const REMOTE_SOURCE = 'postgres://backup_user:s3cret-pass@db.example.com:5432/afdian?sslmode=require'
const REMOTE_TARGET = 'postgres://restore_user:other-pass@db.example.com:5432/afdian_drill?sslmode=require'

function isPrecheck(args: string[]) {
    return args.some((arg) => String(arg).includes('pg_class'))
}

const PRIVATE_DIR = mkdtempSync(path.join(os.tmpdir(), 'afdian-drill-'))
chmodSync(PRIVATE_DIR, 0o700)

afterAll(() => {
    try {
        rmdirSync(PRIVATE_DIR)
    } catch {
        // 目录非空或已清理时忽略
    }
})

function makeTempSqlPath(name: string) {
    return path.join(PRIVATE_DIR, `afdian-${name}-${process.pid}-${Date.now()}.sql`)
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
        expect(() => parseDatabaseUrl('postgres://u:p@localhost/app%3Fdb')).toThrow(/数据库名不合法/)
        expect(() => parseDatabaseUrl('postgres://u:p@localhost/postgresql%3A%2F%2Fevil')).toThrow(/数据库名不合法/)
        expect(() => parseDatabaseUrl('postgres://u:p@localhost/db?sslmode=invalid')).toThrow(/不支持的 sslmode/)
        expect(() => parseDatabaseUrl('postgres://u:p@db.example.com/db')).toThrow(/必须显式设置 sslmode/)
        expect(() => parseDatabaseUrl('postgres://u:p@db.example.com/db?sslmode=disable')).toThrow(/sslmode 必须为 require/)
        expect(parseDatabaseUrl('postgres://u:p@localhost.:5432/app').isLoopback).toBe(true)
        expect(parseDatabaseUrl('postgres://u:p@db.example.com.:5432/app?sslmode=require').host).toBe('db.example.com')
        expect(parseDatabaseUrl(REMOTE_SOURCE)).toMatchObject({ isLoopback: false, sslMode: 'require' })
    })

    it('脱敏输出不包含密码', () => {
        const redacted = redactDatabaseUrl(LOCAL_SOURCE)
        expect(redacted).toBe('localhost:5432/afdian (backup_user@)')
        expect(redacted).not.toContain('s3cret-pass')
        expect(redactSecrets('postgres://u:p@ss@host/db password=abc')).toBe('postgres://<redacted>@host/db password=<redacted>')
        expect(redactSecrets('postgres://:pass@host/db')).toBe('postgres://<redacted>@host/db')
        expect(redactSecrets('postgresql://u:enc%40pass@host/db?password=secret')).toBe('postgresql://<redacted>@host/db?password=<redacted>')
    })

    it('默认只允许 loopback，远端需显式 allowRemote', () => {
        expect(assertSafeDatabaseUrl(LOCAL_SOURCE).host).toBe('localhost')
        expect(assertSafeDatabaseUrl('postgres://u:p@127.0.0.1:5432/db').host).toBe('127.0.0.1')
        expect(assertSafeDatabaseUrl('postgres://u:p@[::1]:5432/db').host).toBe('[::1]')
        expect(() => assertSafeDatabaseUrl(REMOTE_SOURCE)).toThrow(/默认只允许 loopback/)
        expect(assertSafeDatabaseUrl(REMOTE_SOURCE, { allowRemote: true }).host).toBe('db.example.com')
    })

    it('构造 pg_dump/psql 命令时密码只走环境变量', () => {
        const backup = buildBackupCommand({ databaseUrl: LOCAL_SOURCE, outputPath: '/tmp/backup.sql' })
        expect(backup.command).toBe('pg_dump')
        expect(backup.args).toEqual([
            '--format=plain', '--no-owner', '--no-privileges', '--file', '/tmp/backup.sql',
            '--host', 'localhost', '--port', '5432', '--dbname', 'afdian', '--username', 'backup_user',
        ])
        expect(backup.env.PGPASSWORD).toBe('s3cret-pass')
        expect(backup.env.PGSSLMODE).toBeUndefined()
        expect(backup.display).not.toContain('s3cret-pass')
        expect(backup.display).toContain('PGPASSWORD=<redacted>')

        const restore = buildRestoreCommand({ databaseUrl: LOCAL_TARGET, inputPath: '/tmp/backup.sql' })
        expect(restore.command).toBe('psql')
        expect(restore.args).toContain('--set=ON_ERROR_STOP=1')
        expect(restore.args).toContain('/tmp/backup.sql')
        expect(restore.env.PGPASSWORD).toBe('other-pass')
        expect(restore.env.PGPASSFILE).toBe('/dev/null')
        expect(restore.display).not.toContain('other-pass')

        const verify = buildVerifyCommand({ databaseUrl: LOCAL_TARGET })
        expect(verify.args).toEqual(expect.arrayContaining(['--command', 'SELECT 1']))
        expect(verify.env.PGPASSWORD).toBe('other-pass')
        expect(buildBackupCommand({ databaseUrl: LOCAL_SOURCE, outputPath: '/tmp/x.sql' }).env.PGPASSWORD).toBe('s3cret-pass')
        const noPassword = buildRestoreCommand({ databaseUrl: 'postgres://u@localhost/db', inputPath: '/tmp/x.sql' })
        expect(noPassword.env.PGPASSWORD).toBe('')
        expect(noPassword.env.PGSSLMODE).toBeUndefined()
        const remote = buildVerifyCommand({ databaseUrl: REMOTE_TARGET })
        expect(remote.env.PGSSLMODE).toBe('require')
    })

    it('源与目标库相同会被拒绝，drill 计划按 backup→restore→verify 生成且 dry-run 不执行', () => {
        expect(() => buildDrillPlan({ sourceDatabaseUrl: LOCAL_SOURCE, targetDatabaseUrl: LOCAL_SOURCE })).toThrow(/不能与源数据库相同/)
        expect(() => buildDrillPlan({
            sourceDatabaseUrl: LOCAL_SOURCE,
            targetDatabaseUrl: 'postgres://u:p@127.0.0.1:5432/afdian',
        })).toThrow(/不能与源数据库相同/)
        expect(() => buildDrillPlan({
            sourceDatabaseUrl: LOCAL_SOURCE,
            targetDatabaseUrl: 'postgres://u:p@localhost.:5432/afdian',
        })).toThrow(/不能与源数据库相同/)
        const spawnImpl = vi.fn()
        const result = runBackupDrill({
            sourceDatabaseUrl: LOCAL_SOURCE,
            targetDatabaseUrl: LOCAL_TARGET,
            outputPath: '/tmp/afdian-drill.sql',
            dryRun: true,
            spawnImpl,
        })
        expect(result.executed).toBe(false)
        expect(result.plan.steps.map((step: any) => step.name)).toEqual(['precheck', 'backup', 'restore', 'verify'])
        expect(result.plan.steps.every((step: any) => !step.display.includes('s3cret-pass') && !step.display.includes('other-pass'))).toBe(true)
        expect(result.plan.steps.every((step: any) => !('env' in step))).toBe(true)
        expect(JSON.stringify(result.plan)).not.toContain('s3cret-pass')
        expect(JSON.stringify(result.plan)).not.toContain('other-pass')
        expect(spawnImpl).not.toHaveBeenCalled()
    })

    it('真实演练需要 --yes 与输出路径，按 precheck→backup→restore→verify 执行并设 0600 权限', () => {
        const outputPath = makeTempSqlPath('drill-ok')
        cleanup(outputPath)
        try {
            expect(() => runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                outputPath,
                spawnImpl: vi.fn(),
            })).toThrow(/需确认目标为空库并传入 --yes/)

            expect(() => runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                yes: true,
                spawnImpl: vi.fn(),
            })).toThrow(/需要 --output/)

            const calls: Array<{ command: string, args: string[], env: Record<string, string>, options: any }> = []
            const spawnImpl = vi.fn((command: string, args: string[], spawnOptions: any) => {
                calls.push({ command, args, env: spawnOptions.env, options: spawnOptions })
                if (isPrecheck(args)) {
                    return { status: 0, stdout: '0\n', stderr: '' }
                }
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
                timeoutMs: 1234,
            })
            expect(result.executed).toBe(true)
            expect(calls.map((call) => call.command)).toEqual(['psql', 'pg_dump', 'psql', 'psql'])
            expect(isPrecheck(calls[0]!.args)).toBe(true)
            expect(calls[1]!.env.PGPASSWORD).toBe('s3cret-pass')
            expect(calls[2]!.env.PGPASSWORD).toBe('other-pass')
            expect(calls[2]!.args).toContain(outputPath)
            expect(calls[3]!.args).toEqual(expect.arrayContaining(['--command', 'SELECT 1']))
            expect(calls[0]!.options).toMatchObject({ timeout: 1234, killSignal: 'SIGKILL', maxBuffer: expect.any(Number) })
            expect(statSync(outputPath).mode & 0o777).toBe(0o600)
            expect(readFileSync(outputPath, 'utf8')).toContain('backup content')
        } finally {
            cleanup(outputPath)
        }
    })

    it('不继承父进程凭据环境变量，且拒绝非空目标库/已存在输出路径/缺失或空备份', () => {
        const outputPath = makeTempSqlPath('drill-env')
        cleanup(outputPath)
        const previousPassword = process.env.PGPASSWORD
        const previousSsl = process.env.PGSSLMODE
        process.env.PGPASSWORD = 'PARENT_SECRET_PASSWORD'
        process.env.PGSSLMODE = 'disable'
        try {
            const capturedEnvs: Array<Record<string, string>> = []
            const spawnImpl = vi.fn((command: string, args: string[], spawnOptions: { env: Record<string, string> }) => {
                capturedEnvs.push(spawnOptions.env)
                if (isPrecheck(args)) {
                    return { status: 0, stdout: '0', stderr: '' }
                }
                if (command === 'pg_dump') {
                    writeFileSync(outputPath, '-- backup content\n')
                }
                return { status: 0, stdout: '', stderr: '' }
            })
            runBackupDrill({
                sourceDatabaseUrl: 'postgres://backup_user@localhost:5432/afdian',
                targetDatabaseUrl: 'postgres://restore_user@localhost:5432/afdian_drill',
                outputPath,
                yes: true,
                spawnImpl,
            })
            expect(capturedEnvs).toHaveLength(4)
            for (const env of capturedEnvs) {
                expect(env.PGPASSWORD).toBe('')
                expect(env.PGSSLMODE).toBeUndefined()
            }
            expect(capturedEnvs[1]!.PGPASSWORD).not.toBe('PARENT_SECRET_PASSWORD')
        } finally {
            cleanup(outputPath)
            if (previousPassword === undefined) {
                delete process.env.PGPASSWORD
            } else {
                process.env.PGPASSWORD = previousPassword
            }
            if (previousSsl === undefined) {
                delete process.env.PGSSLMODE
            } else {
                process.env.PGSSLMODE = previousSsl
            }
        }

        const existingPath = makeTempSqlPath('drill-existing')
        writeFileSync(existingPath, 'existing')
        try {
            expect(() => runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                outputPath: existingPath,
                yes: true,
                spawnImpl: vi.fn(),
            })).toThrow(/拒绝覆盖/)
        } finally {
            cleanup(existingPath)
        }

        const nonPrivateDir = path.join(PRIVATE_DIR, 'non-private-dir')
        mkdirSync(nonPrivateDir, { recursive: true })
        chmodSync(nonPrivateDir, 0o755)
        try {
            expect(() => runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                outputPath: path.join(nonPrivateDir, 'backup.sql'),
                yes: true,
                spawnImpl: vi.fn(),
            })).toThrow(/必须为私有目录/)
        } finally {
            rmdirSync(nonPrivateDir)
        }

        const notEmptyPath = makeTempSqlPath('drill-not-empty')
        cleanup(notEmptyPath)
        const precheckFailSpawn = vi.fn((_command: string, args: string[]) => {
            if (isPrecheck(args)) {
                return { status: 0, stdout: '3', stderr: '' }
            }
            return { status: 0, stdout: '', stderr: '' }
        })
        expect(() => runBackupDrill({
            sourceDatabaseUrl: LOCAL_SOURCE,
            targetDatabaseUrl: LOCAL_TARGET,
            outputPath: notEmptyPath,
            yes: true,
            spawnImpl: precheckFailSpawn,
        })).toThrow(/目标数据库不是空库/)
        expect(precheckFailSpawn).toHaveBeenCalledTimes(1)

        const missingPath = makeTempSqlPath('drill-missing')
        cleanup(missingPath)
        expect(() => runBackupDrill({
            sourceDatabaseUrl: LOCAL_SOURCE,
            targetDatabaseUrl: LOCAL_TARGET,
            outputPath: missingPath,
            yes: true,
            spawnImpl: vi.fn((_command: string, args: string[]) => {
                if (isPrecheck(args)) {
                    return { status: 0, stdout: '0', stderr: '' }
                }
                return { status: 0, stdout: '', stderr: '' }
            }),
        })).toThrow(/备份文件未生成/)

        const emptyPath = makeTempSqlPath('drill-empty')
        cleanup(emptyPath)
        try {
            expect(() => runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                outputPath: emptyPath,
                yes: true,
                spawnImpl: vi.fn((command: string, args: string[]) => {
                    if (isPrecheck(args)) {
                        return { status: 0, stdout: '0', stderr: '' }
                    }
                    if (command === 'pg_dump') {
                        writeFileSync(emptyPath, '')
                    }
                    return { status: 0, stdout: '', stderr: '' }
                }),
            })).toThrow(/备份文件为空/)
        } finally {
            cleanup(emptyPath)
        }
    })

    it('命令失败时中止后续步骤、清理备份且错误消息不泄露密码', () => {
        const failPath = makeTempSqlPath('drill-fail')
        cleanup(failPath)
        const spawnFail = vi.fn((command: string, args: string[]) => {
            if (isPrecheck(args)) {
                return { status: 0, stdout: '0', stderr: '' }
            }
            if (command === 'pg_dump') {
                writeFileSync(failPath, '-- partial backup')
                return { status: 1, stdout: '', stderr: 'bad password s3cret-pass' }
            }
            return { status: 0, stdout: '', stderr: '' }
        })
        expect(() => runBackupDrill({
            sourceDatabaseUrl: LOCAL_SOURCE,
            targetDatabaseUrl: LOCAL_TARGET,
            outputPath: failPath,
            yes: true,
            spawnImpl: spawnFail,
        })).toThrow(/backup 执行失败/)
        expect(existsSync(failPath)).toBe(false)
        expect(spawnFail).toHaveBeenCalledTimes(2)

        const errorPath = makeTempSqlPath('drill-error')
        cleanup(errorPath)
        try {
            runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                outputPath: errorPath,
                yes: true,
                spawnImpl: vi.fn(() => ({ error: new Error('spawn failed postgres://u:pw@localhost/db'), status: null })),
            })
            expect.unreachable('should throw')
        } catch (error: any) {
            expect(error.message).toContain('precheck 执行失败')
            expect(error.message).not.toContain('pw')
        }

        const restoreFailPath = makeTempSqlPath('drill-restore-fail')
        cleanup(restoreFailPath)
        const restoreFailSpawn = vi.fn((command: string, args: string[]) => {
            if (isPrecheck(args)) {
                return { status: 0, stdout: '0', stderr: '' }
            }
            if (command === 'pg_dump') {
                writeFileSync(restoreFailPath, '-- backup content')
                return { status: 0, stdout: '', stderr: '' }
            }
            return { status: 1, stdout: '', stderr: 'restore failed' }
        })
        expect(() => runBackupDrill({
            sourceDatabaseUrl: LOCAL_SOURCE,
            targetDatabaseUrl: LOCAL_TARGET,
            outputPath: restoreFailPath,
            yes: true,
            spawnImpl: restoreFailSpawn,
        })).toThrow(/restore 执行失败/)
        expect(existsSync(restoreFailPath)).toBe(true)
        expect(statSync(restoreFailPath).mode & 0o777).toBe(0o600)
        expect(restoreFailSpawn).toHaveBeenCalledTimes(3)
        cleanup(restoreFailPath)

        const danglingLink = makeTempSqlPath('drill-dangling-link')
        const danglingTarget = makeTempSqlPath('drill-dangling-target')
        cleanup(danglingLink)
        cleanup(danglingTarget)
        symlinkSync(danglingTarget, danglingLink)
        try {
            expect(() => runBackupDrill({
                sourceDatabaseUrl: LOCAL_SOURCE,
                targetDatabaseUrl: LOCAL_TARGET,
                outputPath: danglingLink,
                yes: true,
                spawnImpl: vi.fn(),
            })).toThrow(/已存在（含符号链接）/)
            expect(existsSync(danglingTarget)).toBe(false)
        } finally {
            cleanup(danglingLink)
            cleanup(danglingTarget)
        }
    })

})
