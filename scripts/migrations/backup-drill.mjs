#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, statSync, unlinkSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '0:0:0:0:0:0:0:1', '[0:0:0:0:0:0:0:1]'])
const ALLOWED_SSL_MODES = new Set(['disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full'])
const REMOTE_STRICT_SSL_MODES = new Set(['require', 'verify-ca', 'verify-full'])
const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000
const DEFAULT_MAX_BUFFER = 1024 * 1024 * 16

function hasControlChars(value) {
    for (const char of value) {
        const code = char.codePointAt(0) || 0
        if (code < 32 || code === 127) {
            return true
        }
    }
    return false
}

export function redactSecrets(text) {
    return String(text)
        .replace(/(postgres(?:ql)?:\/\/[^:\s/@]*:)([^@\s/]+)(@)/gi, '$1<redacted>$3')
        .replace(/(password=)([^&\s]+)/gi, '$1<redacted>')
}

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
    if (/[\s=&?#\\/]|:\/\//.test(database) || hasControlChars(database) || database.startsWith('-')) {
        throw new Error('数据库名不合法（不允许 conninfo/控制字符/空白）')
    }
    const sslMode = (url.searchParams.get('sslmode') || '').toLowerCase()
    if (sslMode && !ALLOWED_SSL_MODES.has(sslMode)) {
        throw new Error(`不支持的 sslmode：${sslMode}`)
    }
    const username = decodeURIComponent(url.username || '')
    if (hasControlChars(username) || /\s/.test(username)) {
        throw new Error('数据库用户名不合法')
    }
    const isLoopback = LOOPBACK_HOSTS.has(url.hostname)
    if (!isLoopback && sslMode && !REMOTE_STRICT_SSL_MODES.has(sslMode)) {
        throw new Error('远端数据库的 sslmode 必须为 require/verify-ca/verify-full')
    }
    if (!isLoopback && !sslMode) {
        throw new Error('远端数据库必须显式设置 sslmode=require 或 verify-ca/verify-full')
    }
    return {
        host: url.hostname,
        port: url.port || '5432',
        username,
        password: decodeURIComponent(url.password || ''),
        database,
        sslMode,
        isLoopback,
    }
}

export function redactDatabaseUrl(rawUrl) {
    const parsed = parseDatabaseUrl(rawUrl)
    const auth = parsed.username ? `${parsed.username}@` : ''
    return `${parsed.host}:${parsed.port}/${parsed.database}${auth ? ` (${auth})` : ''}`
}

export function assertSafeDatabaseUrl(rawUrl, { allowRemote = false } = {}) {
    const parsed = parseDatabaseUrl(rawUrl)
    if (!parsed.isLoopback && !allowRemote) {
        throw new Error(`默认只允许 loopback 数据库（当前主机 ${parsed.host}）；远端/生产目标需显式传入 --allow-remote`)
    }
    return parsed
}

function buildMinimalEnv(parsed) {
    const env = {
        PATH: process.env.PATH || '',
        HOME: process.env.HOME || '',
        LANG: process.env.LANG || 'C.UTF-8',
    }
    // 始终显式设置/清空凭据相关环境变量，不继承父进程的 PGPASSWORD/PGSSLMODE；禁用 ~/.pgpass 隐式凭据
    env.PGPASSWORD = parsed.password || ''
    env.PGPASSFILE = '/dev/null'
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

/** @param {any} [options] */
export function buildBackupCommand({ databaseUrl, outputPath, pgDumpPath = 'pg_dump' } = {}) {
    const parsed = parseDatabaseUrl(databaseUrl)
    if (!outputPath) {
        throw new Error('缺少备份输出路径')
    }
    const args = ['--format=plain', '--no-owner', '--no-privileges', '--file', outputPath, ...connectionArgs(parsed)]
    return {
        command: pgDumpPath,
        args,
        env: buildMinimalEnv(parsed),
        display: `${pgDumpPath} ${args.join(' ')} (PGPASSWORD=<redacted>)`,
    }
}

/** @param {any} [options] */
export function buildRestoreCommand({ databaseUrl, inputPath, psqlPath = 'psql' } = {}) {
    const parsed = parseDatabaseUrl(databaseUrl)
    if (!inputPath) {
        throw new Error('缺少备份输入路径')
    }
    const args = [...connectionArgs(parsed), '--set=ON_ERROR_STOP=1', '--file', inputPath]
    return {
        command: psqlPath,
        args,
        env: buildMinimalEnv(parsed),
        display: `${psqlPath} ${args.join(' ')} (PGPASSWORD=<redacted>)`,
    }
}

/** @param {any} [options] */
export function buildVerifyCommand({ databaseUrl, psqlPath = 'psql' } = {}) {
    const parsed = parseDatabaseUrl(databaseUrl)
    const args = [...connectionArgs(parsed), '--set=ON_ERROR_STOP=1', '--tuples-only', '--no-align', '--command', 'SELECT 1']
    return {
        command: psqlPath,
        args,
        env: buildMinimalEnv(parsed),
        display: `${psqlPath} ${args.join(' ')} (PGPASSWORD=<redacted>)`,
    }
}

/** @param {any} [options] */
export function buildTargetEmptyCheckCommand({ databaseUrl, psqlPath = 'psql' } = {}) {
    const parsed = parseDatabaseUrl(databaseUrl)
    const args = [
        ...connectionArgs(parsed),
        '--set=ON_ERROR_STOP=1',
        '--tuples-only',
        '--no-align',
        '--command',
        'SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname NOT IN (\'pg_catalog\', \'information_schema\', \'pg_toast\') AND c.relkind IN (\'r\', \'p\', \'v\', \'m\', \'S\', \'f\')',
    ]
    return {
        command: psqlPath,
        args,
        env: buildMinimalEnv(parsed),
        display: `${psqlPath} ${args.join(' ')} (PGPASSWORD=<redacted>)`,
    }
}

function sourceTargetKey(parsed) {
    const host = parsed.isLoopback ? 'loopback' : parsed.host.toLowerCase().replace(/\.$/, '')
    return `${host}:${parsed.port}/${parsed.database}`
}

/** @param {any} [options] */
export function buildDrillPlan({ sourceDatabaseUrl, targetDatabaseUrl, outputPath = 'afdian-backup.sql', allowRemote = false, pgDumpPath = 'pg_dump', psqlPath = 'psql' } = {}) {
    const source = assertSafeDatabaseUrl(sourceDatabaseUrl, { allowRemote })
    const target = assertSafeDatabaseUrl(targetDatabaseUrl, { allowRemote })
    if (sourceTargetKey(source) === sourceTargetKey(target)) {
        throw new Error('恢复目标数据库不能与源数据库相同；请准备独立目标库')
    }
    const steps = [
        { name: 'precheck', ...buildTargetEmptyCheckCommand({ databaseUrl: targetDatabaseUrl, psqlPath }) },
        { name: 'backup', ...buildBackupCommand({ databaseUrl: sourceDatabaseUrl, outputPath, pgDumpPath }) },
        { name: 'restore', ...buildRestoreCommand({ databaseUrl: targetDatabaseUrl, inputPath: outputPath, psqlPath }) },
        { name: 'verify', ...buildVerifyCommand({ databaseUrl: targetDatabaseUrl, psqlPath }) },
    ].map(({ name, command, args, display }) => ({ name, command, args, display }))
    return {
        source: redactDatabaseUrl(sourceDatabaseUrl),
        target: redactDatabaseUrl(targetDatabaseUrl),
        outputPath,
        steps,
    }
}

/** @param {any} [options] */
export function runBackupDrill(options = {}) {
    const {
        sourceDatabaseUrl,
        targetDatabaseUrl,
        outputPath,
        allowRemote = false,
        dryRun = false,
        yes = false,
        timeoutMs = DEFAULT_TIMEOUT_MS,
        maxBuffer = DEFAULT_MAX_BUFFER,
        spawnImpl = spawnSync,
        existsImpl = existsSync,
        statImpl = statSync,
        lstatImpl = lstatSync,
        chmodImpl = chmodSync,
        unlinkImpl = unlinkSync,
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
    const outputDir = path.dirname(outputPath)
    try {
        const dirStat = statImpl(outputDir)
        if (!dirStat.isDirectory() || (dirStat.mode & 0o077) !== 0) {
            throw new Error(`备份输出目录必须为私有目录（chmod 0700）：${outputDir}`)
        }
    } catch (error) {
        if (error?.code === 'ENOENT') {
            throw new Error(`备份输出目录不存在：${outputDir}`)
        }
        throw error
    }
    try {
        lstatImpl(outputPath)
        throw new Error(`备份输出路径已存在（含符号链接），拒绝覆盖：${outputPath}`)
    } catch (error) {
        if (error?.code !== 'ENOENT') {
            throw error
        }
    }
    // 内部执行步骤携带真实环境变量，不随 plan 返回，避免序列化泄漏密码
    const internalSteps = [
        { name: 'precheck', ...buildTargetEmptyCheckCommand({ databaseUrl: targetDatabaseUrl }) },
        { name: 'backup', ...buildBackupCommand({ databaseUrl: sourceDatabaseUrl, outputPath }) },
        { name: 'restore', ...buildRestoreCommand({ databaseUrl: targetDatabaseUrl, inputPath: outputPath }) },
        { name: 'verify', ...buildVerifyCommand({ databaseUrl: targetDatabaseUrl }) },
    ]
    let backupCreated = false
    try {
        for (const step of internalSteps) {
            const result = spawnImpl(step.command, step.args, {
                env: step.env,
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'pipe'],
                timeout: timeoutMs,
                killSignal: 'SIGKILL',
                maxBuffer,
            })
            if (result?.error) {
                throw new Error(`${step.name} 执行失败：${redactSecrets(result.error.message)}`)
            }
            if (result?.status !== 0) {
                throw new Error(`${step.name} 执行失败（exit=${result?.status}）：${step.display}`)
            }
            if (step.name === 'precheck' && String(result?.stdout || '').trim() !== '0') {
                throw new Error('目标数据库不是空库，拒绝恢复；请准备独立空目标库')
            }
            if (step.name === 'backup') {
                let fileStat
                try {
                    fileStat = lstatImpl(plan.outputPath)
                } catch {
                    throw new Error(`备份文件未生成：${plan.outputPath}`)
                }
                if (fileStat.isSymbolicLink() || !fileStat.isFile()) {
                    throw new Error(`备份文件不是普通文件：${plan.outputPath}`)
                }
                chmodImpl(plan.outputPath, 0o600)
                if (statImpl(plan.outputPath).size <= 0) {
                    throw new Error(`备份文件为空：${plan.outputPath}`)
                }
                backupCreated = true
            }
        }
        return { executed: true, plan }
    } catch (error) {
        if (!backupCreated) {
            try {
                if (existsImpl(plan.outputPath)) {
                    lstatImpl(plan.outputPath)
                    unlinkImpl(plan.outputPath)
                }
            } catch {
                // 清理失败不影响原始错误
            }
        }
        throw error
    }
}

function parseArgs(argv) {
    const options = {
        sourceDatabaseUrl: process.env.DATABASE_URL,
        targetDatabaseUrl: process.env.BACKUP_DRILL_TARGET_URL,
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
        } else if (arg.startsWith('--output=')) {
            options.outputPath = arg.slice('--output='.length)
        } else if (arg.startsWith('--')) {
            throw new Error(`不支持的参数：${arg.split('=', 1)[0]}（源/目标连接串请使用 DATABASE_URL 与 BACKUP_DRILL_TARGET_URL 环境变量）`)
        } else {
            throw new Error('不支持的位置参数；源/目标连接串请使用环境变量')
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
        process.stderr.write(`${redactSecrets(error?.message || error)}\n`)
        process.exit(1)
    }
}
