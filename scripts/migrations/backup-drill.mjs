#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

/**
 * @typedef {object} BackupCommandOptions
 * @property {string} [databaseUrl]
 * @property {string} [outputPath]
 * @property {string} [inputPath]
 * @property {string} [pgDumpPath]
 * @property {string} [psqlPath]
 */
/**
 * @typedef {object} DrillPlanOptions
 * @property {string} [sourceDatabaseUrl]
 * @property {string} [targetDatabaseUrl]
 * @property {string} [outputPath]
 * @property {boolean} [allowRemote]
 * @property {string} [pgDumpPath]
 * @property {string} [psqlPath]
 */

export function parseDatabaseUrl(rawUrl) {
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
        throw new Error('缺少数据库连接 URL')
    }
    let url
    try {
        url = new URL(rawUrl)
    } catch {
        throw new Error('数据库连接 URL 格式不合法')
    }
    if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
        throw new Error('仅支持 postgres:// 或 postgresql:// 连接 URL')
    }
    const database = decodeURIComponent(url.pathname.replace(/^\//, ''))
    if (!url.hostname || !database) {
        throw new Error('数据库连接 URL 需要包含主机与数据库名')
    }
    return {
        host: url.hostname,
        port: url.port || '5432',
        username: decodeURIComponent(url.username || ''),
        password: decodeURIComponent(url.password || ''),
        database,
        sslMode: url.searchParams.get('sslmode') || '',
    }
}

export function redactDatabaseUrl(rawUrl) {
    const parsed = parseDatabaseUrl(rawUrl)
    const auth = parsed.username ? `${parsed.username}@` : ''
    return `${parsed.host}:${parsed.port}/${parsed.database}${auth ? ` (${auth})` : ''}`
}

export function assertSafeDatabaseUrl(rawUrl, { allowRemote = false } = {}) {
    const parsed = parseDatabaseUrl(rawUrl)
    if (!LOOPBACK_HOSTS.has(parsed.host) && !allowRemote) {
        throw new Error(`默认只允许 loopback 数据库（当前主机 ${parsed.host}）；远端/生产目标需显式传入 --allow-remote`)
    }
    return parsed
}

function buildPgEnv(parsed) {
    const env = {}
    if (parsed.password) {
        env.PGPASSWORD = parsed.password
    }
    if (parsed.sslMode) {
        env.PGSSLMODE = parsed.sslMode
    }
    return env
}

function connectionArgs(parsed) {
    const args = ['--host', parsed.host, '--port', parsed.port, '--dbname', parsed.database]
    if (parsed.username) {
        args.push('--username', parsed.username)
    }
    return args
}

/** @param {BackupCommandOptions} [options] */
export function buildBackupCommand({ databaseUrl, outputPath, pgDumpPath = 'pg_dump' } = {}) {
    const parsed = parseDatabaseUrl(databaseUrl)
    if (!outputPath) {
        throw new Error('缺少备份输出路径')
    }
    const args = ['--format=plain', '--no-owner', '--no-privileges', '--file', outputPath, ...connectionArgs(parsed)]
    return {
        command: pgDumpPath,
        args,
        env: buildPgEnv(parsed),
        display: `${pgDumpPath} ${args.join(' ')} (PGPASSWORD=<redacted>)`,
    }
}

/** @param {BackupCommandOptions} [options] */
export function buildRestoreCommand({ databaseUrl, inputPath, psqlPath = 'psql' } = {}) {
    const parsed = parseDatabaseUrl(databaseUrl)
    if (!inputPath) {
        throw new Error('缺少备份输入路径')
    }
    const args = [...connectionArgs(parsed), '--set=ON_ERROR_STOP=1', '--file', inputPath]
    return {
        command: psqlPath,
        args,
        env: buildPgEnv(parsed),
        display: `${psqlPath} ${args.join(' ')} (PGPASSWORD=<redacted>)`,
    }
}

/** @param {BackupCommandOptions} [options] */
export function buildVerifyCommand({ databaseUrl, psqlPath = 'psql' } = {}) {
    const parsed = parseDatabaseUrl(databaseUrl)
    const args = [...connectionArgs(parsed), '--set=ON_ERROR_STOP=1', '--command', 'SELECT 1']
    return {
        command: psqlPath,
        args,
        env: buildPgEnv(parsed),
        display: `${psqlPath} ${args.join(' ')} (PGPASSWORD=<redacted>)`,
    }
}

function sourceTargetKey(parsed) {
    return `${parsed.host}:${parsed.port}/${parsed.database}`
}

/** @param {DrillPlanOptions} [options] */
export function buildDrillPlan({ sourceDatabaseUrl, targetDatabaseUrl, outputPath = 'afdian-backup.sql', allowRemote = false, pgDumpPath = 'pg_dump', psqlPath = 'psql' } = {}) {
    const source = assertSafeDatabaseUrl(sourceDatabaseUrl, { allowRemote })
    const target = assertSafeDatabaseUrl(targetDatabaseUrl, { allowRemote })
    if (sourceTargetKey(source) === sourceTargetKey(target)) {
        throw new Error('恢复目标数据库不能与源数据库相同；请准备独立目标库')
    }
    const backup = buildBackupCommand({ databaseUrl: sourceDatabaseUrl, outputPath, pgDumpPath })
    const restore = buildRestoreCommand({ databaseUrl: targetDatabaseUrl, inputPath: outputPath, psqlPath })
    const verify = buildVerifyCommand({ databaseUrl: targetDatabaseUrl, psqlPath })
    return {
        source: redactDatabaseUrl(sourceDatabaseUrl),
        target: redactDatabaseUrl(targetDatabaseUrl),
        outputPath,
        steps: [
            { name: 'backup', command: backup.command, args: backup.args, env: backup.env, display: backup.display },
            { name: 'restore', command: restore.command, args: restore.args, env: restore.env, display: restore.display },
            { name: 'verify', command: verify.command, args: verify.args, env: verify.env, display: verify.display },
        ],
    }
}

/**
 * @param {any} [options]
 */
export function runBackupDrill(options = {}) {
    const {
        sourceDatabaseUrl,
        targetDatabaseUrl,
        outputPath,
        allowRemote = false,
        dryRun = false,
        yes = false,
        spawnImpl = spawnSync,
        existsImpl = existsSync,
        statImpl = statSync,
    } = options
    const plan = buildDrillPlan({
        sourceDatabaseUrl,
        targetDatabaseUrl,
        outputPath: outputPath || 'afdian-backup.sql',
        allowRemote,
    })
    if (dryRun) {
        return { executed: false, plan }
    }
    if (!yes) {
        throw new Error('备份/恢复演练会写入目标数据库，需确认目标为空库并传入 --yes')
    }
    if (!outputPath) {
        throw new Error('真实演练需要 --output 指定备份文件路径')
    }
    for (const step of plan.steps) {
        const result = spawnImpl(step.command, step.args, {
            env: { ...process.env, ...step.env },
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'pipe'],
        })
        if (result?.error) {
            throw new Error(`${step.name} 执行失败：${result.error.message}`)
        }
        if (result?.status !== 0) {
            throw new Error(`${step.name} 执行失败（exit=${result?.status}）：${step.display}`)
        }
        if (step.name === 'backup') {
            if (!existsImpl(plan.outputPath)) {
                throw new Error(`备份文件未生成：${plan.outputPath}`)
            }
            if (statImpl(plan.outputPath).size <= 0) {
                throw new Error(`备份文件为空：${plan.outputPath}`)
            }
        }
    }
    return { executed: true, plan }
}

function parseArgs(argv) {
    const options = {
        sourceDatabaseUrl: process.env.DATABASE_URL,
        targetDatabaseUrl: undefined,
        outputPath: undefined,
        allowRemote: false,
        dryRun: false,
        yes: false,
    }
    for (const arg of argv) {
        if (arg === '--') {
            continue
        }
        if (arg === '--dry-run') {
            options.dryRun = true
        } else if (arg === '--yes') {
            options.yes = true
        } else if (arg === '--allow-remote') {
            options.allowRemote = true
        } else if (arg.startsWith('--source=')) {
            options.sourceDatabaseUrl = arg.slice('--source='.length)
        } else if (arg.startsWith('--target=')) {
            options.targetDatabaseUrl = arg.slice('--target='.length)
        } else if (arg.startsWith('--output=')) {
            options.outputPath = arg.slice('--output='.length)
        } else {
            throw new Error(`不支持的参数：${arg}`)
        }
    }
    return options
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        const options = parseArgs(process.argv.slice(2))
        const result = runBackupDrill(options)
        process.stdout.write(`源库：${result.plan.source}\n目标库：${result.plan.target}\n备份文件：${result.plan.outputPath}\n`)
        for (const step of result.plan.steps) {
            process.stdout.write(`[${step.name}] ${step.display}\n`)
        }
        process.stdout.write(result.executed ? '备份/恢复/校验演练完成\n' : 'dry-run：未执行任何命令（需 --yes 与真实 pg_dump/psql 环境）\n')
    } catch (error) {
        process.stderr.write(`${error?.message || error}\n`)
        process.exit(1)
    }
}
