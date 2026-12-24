#!/usr/bin/env node
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { performance } from 'node:perf_hooks'
import { setTimeout as sleep } from 'node:timers/promises'
import playwright from 'playwright-core'

const { chromium } = playwright
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outputDir = path.join(rootDir, '.output')
const artifactDir = path.join(rootDir, 'artifacts/ui-audit')
const port = Number(process.env.PERF_PORT || 3107)
const baseURL = `http://127.0.0.1:${port}`

export const BUDGETS = {
    publicBytes: 4 * 1024 * 1024,
    maxJsChunkBytes: 600 * 1024,
    maxCssChunkBytes: 80 * 1024,
    apiP95Ms: 250,
    pageTtfbMs: 800,
    pageDclMs: 2500,
    pageLoadMs: 3500,
    pageResourceBytes: 2 * 1024 * 1024,
}

function walkFiles(dir) {
    if (!existsSync(dir)) {
        return []
    }
    const result = []
    for (const entry of readdirSync(dir)) {
        const full = path.join(dir, entry)
        const stat = statSync(full)
        if (stat.isDirectory()) {
            result.push(...walkFiles(full))
        } else {
            result.push({ path: full, size: stat.size })
        }
    }
    return result
}

function resolveBrowserExecutable() {
    if (process.env.VISUAL_CHROMIUM_EXECUTABLE && existsSync(process.env.VISUAL_CHROMIUM_EXECUTABLE)) {
        return process.env.VISUAL_CHROMIUM_EXECUTABLE
    }
    const bundled = chromium.executablePath()
    if (bundled && existsSync(bundled)) {
        return bundled
    }
    const cacheDir = path.join(os.homedir(), '.cache/ms-playwright')
    if (existsSync(cacheDir)) {
        const candidate = readdirSync(cacheDir)
            .filter((name) => /^chromium-\d+$/.test(name))
            .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
            .map((name) => path.join(cacheDir, name, 'chrome-linux64/chrome'))
            .find((file) => existsSync(file))
        if (candidate) {
            return candidate
        }
    }
    throw new Error('未找到 Chromium 可执行文件；请设置 VISUAL_CHROMIUM_EXECUTABLE')
}

function percentile(values, ratio) {
    const sorted = [...values].sort((a, b) => a - b)
    const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * ratio) - 1))
    return Number((sorted[index] || 0).toFixed(1))
}

function measureOutputBudgets() {
    const publicFiles = walkFiles(path.join(outputDir, 'public')).filter((file) => !file.path.endsWith('.map'))
    const assets = publicFiles.filter((file) => /\.(js|css)$/.test(file.path))
    const jsFiles = assets.filter((file) => file.path.endsWith('.js')).sort((a, b) => b.size - a.size)
    const cssFiles = assets.filter((file) => file.path.endsWith('.css')).sort((a, b) => b.size - a.size)
    const publicBytes = publicFiles.reduce((sum, file) => sum + file.size, 0)
    const maxJsChunkBytes = jsFiles[0]?.size || 0
    const maxCssChunkBytes = cssFiles[0]?.size || 0
    const checks = [
        { name: 'publicBytes', actual: publicBytes, budget: BUDGETS.publicBytes, unit: 'bytes', pass: publicBytes <= BUDGETS.publicBytes },
        { name: 'maxJsChunkBytes', actual: maxJsChunkBytes, budget: BUDGETS.maxJsChunkBytes, unit: 'bytes', pass: maxJsChunkBytes <= BUDGETS.maxJsChunkBytes, file: jsFiles[0] ? path.relative(rootDir, jsFiles[0].path) : '' },
        { name: 'maxCssChunkBytes', actual: maxCssChunkBytes, budget: BUDGETS.maxCssChunkBytes, unit: 'bytes', pass: maxCssChunkBytes <= BUDGETS.maxCssChunkBytes, file: cssFiles[0] ? path.relative(rootDir, cssFiles[0].path) : '' },
    ]
    return { checks, fileCount: publicFiles.length, jsChunkCount: jsFiles.length, cssChunkCount: cssFiles.length }
}

async function measureApiBudgets() {
    const endpoints = ['/api/health', '/api/auth/oauth-config', '/api/auth/auth0-connections']
    const results = []
    for (const [endpointIndex, endpoint] of endpoints.entries()) {
        const durations = []
        let lastStatus = 0
        for (let index = 0; index < 21; index += 1) {
            const started = performance.now()
            const response = await fetch(`${baseURL}${endpoint}`, { headers: { 'x-forwarded-for': `10.0.${endpointIndex + 1}.${index + 1}` } })
            const body = await response.json().catch(() => null)
            lastStatus = response.status
            if (!response.ok || body?.statusCode !== 200) {
                throw new Error(`API 性能预算目标异常：${endpoint} status=${response.status} bodyStatus=${body?.statusCode}`)
            }
            const elapsed = performance.now() - started
            if (index >= 2) {
                durations.push(elapsed)
            }
        }
        const p95 = percentile(durations, 0.95)
        results.push({
            endpoint,
            status: lastStatus,
            samples: durations.length,
            avgMs: Number((durations.reduce((sum, item) => sum + item, 0) / durations.length).toFixed(1)),
            p95Ms: p95,
            maxMs: Number(Math.max(...durations).toFixed(1)),
            budgetP95Ms: BUDGETS.apiP95Ms,
            pass: p95 <= BUDGETS.apiP95Ms,
        })
    }
    return results
}

async function measurePageBudgets(browser) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light', locale: 'zh-CN', reducedMotion: 'reduce' })
    await context.addCookies([{ name: 'afdian_theme', value: 'light', url: baseURL }, { name: 'afdian_locale', value: 'zh-CN', url: baseURL }])
    const page = await context.newPage()
    const pageErrors = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    page.on('console', (message) => {
        if (message.type() === 'error') {
            pageErrors.push(`console:${message.text()}`)
        }
    })
    await page.route('**/api/**', async (route) => {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ statusCode: 200, data: null }) })
    })
    const results = []
    for (const route of ['/login', '/about']) {
        const response = await page.goto(`${baseURL}${route}`, { waitUntil: 'load', timeout: 20000 })
        if (!response || !response.ok()) {
            throw new Error(`页面性能预算目标异常：${route} status=${response?.status()}`)
        }
        await page.waitForTimeout(300)
        if (pageErrors.length) {
            throw new Error(`页面性能预算目标存在浏览器错误：${route} ${pageErrors.join(' | ')}`)
        }
        const metrics = await page.evaluate(() => {
            const nav = performance.getEntriesByType('navigation')[0]
            const resources = performance.getEntriesByType('resource').filter((entry) => /\.(js|css)(\?|$)/.test(entry.name))
            return {
                ttfbMs: Math.round(nav.responseStart - nav.startTime),
                dclMs: Math.round(nav.domContentLoadedEventEnd - nav.startTime),
                loadMs: Math.round(nav.loadEventEnd - nav.startTime),
                resourceBytes: resources.reduce((sum, entry) => sum + (entry.transferSize || entry.encodedBodySize || 0), 0),
                resourceCount: resources.length,
            }
        })
        results.push({
            route,
            responseStatus: response.status(),
            ...metrics,
            budgets: { ttfbMs: BUDGETS.pageTtfbMs, dclMs: BUDGETS.pageDclMs, loadMs: BUDGETS.pageLoadMs, resourceBytes: BUDGETS.pageResourceBytes },
            pass: metrics.ttfbMs <= BUDGETS.pageTtfbMs
                && metrics.dclMs <= BUDGETS.pageDclMs
                && metrics.loadMs <= BUDGETS.pageLoadMs
                && metrics.resourceBytes <= BUDGETS.pageResourceBytes,
        })
    }
    await context.close()
    return results
}

async function waitServerReady() {
    for (let i = 0; i < 120; i += 1) {
        try {
            if ((await fetch(`${baseURL}/api/health`)).ok) {
                return
            }
        } catch {
            // server not ready
        }
        await sleep(400)
    }
    throw new Error('性能基线服务未按时启动')
}

async function run() {
    if (!existsSync(path.join(outputDir, 'server/index.mjs'))) {
        throw new Error('未找到 .output/server/index.mjs，请先运行 pnpm build')
    }
    const output = measureOutputBudgets()
    const localSecret = randomBytes(32).toString('hex')
    const server = spawn(process.execPath, ['.output/server/index.mjs'], {
        cwd: rootDir,
        env: {
            PATH: process.env.PATH || '',
            HOME: process.env.HOME || '',
            LANG: process.env.LANG || 'C.UTF-8',
            PORT: String(port),
            HOST: '127.0.0.1',
            NODE_ENV: 'production',
            JWT_SECRET: localSecret,
            BETTER_AUTH_SECRET: localSecret,
            BASE_URL: baseURL,
            TRUST_PROXY: 'true',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stderrTail = ''
    server.stderr.on('data', (chunk) => {
        stderrTail = `${stderrTail}${String(chunk)}`.slice(-1500)
    })
    const sanitizeStderr = () => stderrTail.split(localSecret).join('[redacted]')
    let browser
    let api = []
    let pages = []
    try {
        await waitServerReady()
        api = await measureApiBudgets()
        browser = await chromium.launch({ executablePath: resolveBrowserExecutable(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
        pages = await measurePageBudgets(browser)
    } catch (error) {
        const detail = sanitizeStderr()
        if (detail) {
            throw new Error(`${error?.message || error}\nserver stderr tail:\n${detail}`)
        }
        throw error
    } finally {
        if (browser) {
            await browser.close().catch(() => undefined)
        }
        try {
            server.kill('SIGKILL')
        } catch {
            // ignore
        }
    }
    const allChecks = [
        ...output.checks,
        ...api.map((item) => ({ name: `api:${item.endpoint}`, actual: item.p95Ms, budget: item.budgetP95Ms, unit: 'ms(p95)', pass: item.pass })),
        ...pages.map((item) => ({ name: `page:${item.route}`, actual: item.loadMs, budget: BUDGETS.pageLoadMs, unit: 'ms(load)', pass: item.pass })),
    ]
    const failed = allChecks.filter((item) => !item.pass)
    const report = {
        generatedAt: new Date().toISOString(),
        budgets: BUDGETS,
        output,
        api,
        pages,
        passed: failed.length === 0,
        failed,
    }
    mkdirSync(artifactDir, { recursive: true })
    writeFileSync(path.join(artifactDir, 't4d-perf-budget.json'), `${JSON.stringify(report, null, 2)}\n`)
    for (const check of allChecks) {
        process.stdout.write(`${check.pass ? 'PASS' : 'FAIL'} ${check.name} actual=${check.actual}${check.unit} budget=${check.budget}${check.file ? ` file=${check.file}` : ''}\n`)
    }
    if (failed.length) {
        throw new Error(`性能预算未达标：${failed.map((item) => item.name).join(', ')}`)
    }
    process.stdout.write(`PASS performance budget (public=${output.checks[0].actual} bytes, api=${api.length}, pages=${pages.length})\n`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    run().catch((error) => {
        process.stderr.write(`${error?.stack || error}\n`)
        process.exit(1)
    })
}
