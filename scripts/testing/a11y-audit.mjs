#!/usr/bin/env node
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import playwright from 'playwright-core'
import axe from 'axe-core'

const { chromium } = playwright
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const artifactDir = path.join(rootDir, 'artifacts/ui-audit')
const screenshotDir = path.join(artifactDir, 'screenshots')
const port = Number(process.env.A11Y_PORT || 3105)
const baseURL = `http://127.0.0.1:${port}`
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const user = { id: 'u1', username: 'audit', nickname: 'Audit', email: 'audit@example.com', role: 'ADMIN', initialPassword: false, initialEmail: false, emailVerified: true, createdAt: '2026-01-01T00:00:00.000Z' }
const plan = { id: 'plan-1', paymentChannel: 'afdian', channelPlanId: 'cp1', title: 'Monthly Support', amount: '10.00', currency: 'CNY', productType: 0, month: 1, showAmount: '12.00', discount: '8.33', description: 'Support ongoing development', enabled: true, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z' }
const order = { id: 'order-1', paymentChannel: 'afdian', channelOrderId: 'co1', customOrderId: 'ao1', status: 'PAID', amount: '10.00', currency: 'CNY', userId: 'u1', planId: 'plan-1', plan, user, createdAt: '2026-01-03T00:00:00.000Z', updatedAt: '2026-01-04T00:00:00.000Z' }
const pagination = { currentPage: 1, perPage: 20, totalPages: 1, totalItems: 1 }
const paginated = (items) => ({ statusCode: 200, data: { items, pagination } })
const codeRow = { id: 'code-1', code: 'abc123', type: 'email_verify', used: false, expiresAt: '2026-01-05T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z', userId: 'u1', user }
const logRow = { id: 'log-1', payload: { ec: 200, data: { order: { custom_order_id: 'ao1', status: 2 } } }, createdAt: '2026-01-03T00:00:00.000Z', updatedAt: '2026-01-03T00:00:00.000Z' }
const mocks = {
    '/api/user/info': { statusCode: 200, data: user },
    '/api/auth/login': { statusCode: 200, data: { requirePasswordChange: false, requireEmailChange: false, requireEmailVerification: false } },
    '/api/plans': paginated([plan]),
    '/api/orders': paginated([order]),
    '/api/orders/order-1': { statusCode: 200, data: { order } },
    '/api/admin/orders': paginated([order]),
    '/api/admin/plans': paginated([plan]),
    '/api/admin/users': paginated([user]),
    '/api/admin/verification-codes': paginated([codeRow]),
    '/api/admin/webhook-logs': paginated([logRow]),
    '/api/auth/auth0-connections': { statusCode: 200, data: { connections: [] } },
    '/api/auth/oauth-config': { statusCode: 200, data: { enabled: false } },
}

const uiText = (en) => en
    ? {
        login: 'Sign in', register: 'Sign up', forgot: 'Forgot password', reset: 'Reset password', about: 'About afdian-linker',
        home: 'Welcome to Afdian Linker', checkout: 'Support Our Work', profile: 'Profile', orders: 'My Orders',
        dialog: 'Order Details', orderNo: 'Order No.', viewDetails: 'View order details', viewOrder: 'View Order',
        adminOrders: 'Recent Orders', adminPlans: 'Plans', adminUsers: 'User Management', adminCodes: 'Verification Codes', adminLogs: 'Webhook Logs',
        loginButton: 'Sign in',
    }
    : {
        login: '登录', register: '注册', forgot: '找回密码', reset: '重置密码', about: '关于 afdian-linker',
        home: '欢迎使用爱发电助手', checkout: '支持我们的工作', profile: '个人资料', orders: '我的订单',
        dialog: '订单详情', orderNo: '订单号', viewDetails: '查看订单详情', viewOrder: '查看订单',
        adminOrders: '最近订单', adminPlans: '方案列表', adminUsers: '用户管理', adminCodes: '验证码列表', adminLogs: 'Webhook日志',
        loginButton: '登录',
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
    const candidate = existsSync(cacheDir)
        ? path.join(cacheDir, 'chromium-1259/chrome-linux64/chrome')
        : ''
    if (candidate && existsSync(candidate)) {
        return candidate
    }
    throw new Error('未找到 Chromium 可执行文件；请设置 VISUAL_CHROMIUM_EXECUTABLE')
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
    throw new Error('服务未按时启动')
}

async function attachMocks(page) {
    await page.route('**/api/**', async (route) => {
        const pathname = new URL(route.request().url()).pathname
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(mocks[pathname] || { statusCode: 200, data: null }),
        })
    })
}

async function runAxe(page) {
    await page.evaluate(axe.source)
    return page.evaluate(async (tags) => await window.axe.run(document, { runOnly: { type: 'tag', values: tags } }), AXE_TAGS)
}

async function collectTokenContrast(page) {
    return page.evaluate(() => {
        function parseColor(value) {
            const probe = document.createElement('span')
            probe.style.color = value
            document.body.appendChild(probe)
            const normalized = getComputedStyle(probe).color
            probe.remove()
            const match = normalized.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/)
            if (!match) {
                throw new Error(`无法解析颜色：${value} -> ${normalized}`)
            }
            return { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]), a: match[4] === undefined ? 1 : Number(match[4]) }
        }
        function luminance({ r, g, b }) {
            const [rs, gs, bs] = [r, g, b].map((v) => {
                const c = v / 255
                return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
            })
            return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs
        }
        function contrast(fg, bg) {
            const f = luminance(parseColor(fg))
            const b0 = luminance(parseColor(bg))
            const [light, dark] = f > b0 ? [f, b0] : [b0, f]
            return Number(((light + 0.05) / (dark + 0.05)).toFixed(2))
        }
        const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
        const pairs = [
            ['text/bg', 'var(--caomei-color-text)', 'var(--caomei-color-bg)'],
            ['primary-text/bg', 'var(--caomei-color-primary-text)', 'var(--caomei-color-bg)'],
            ['primary-foreground/primary', 'var(--caomei-color-primary-foreground)', 'var(--caomei-color-primary)'],
            ['primary-solid/on-solid', 'var(--caomei-color-on-solid)', 'var(--caomei-color-primary-solid)'],
            ['success-solid/on-solid', 'var(--caomei-color-on-solid)', 'var(--caomei-color-success-solid)'],
            ['warning-solid/on-solid', 'var(--caomei-color-on-solid)', 'var(--caomei-color-warning-solid)'],
            ['danger-solid/on-solid', 'var(--caomei-color-on-solid)', 'var(--caomei-color-danger-solid)'],
        ]
        for (const channel of ['alipay', 'wechat', 'stripe', 'paypal', 'applepay', 'afdian', 'patreon']) {
            pairs.push([`channel-${channel}/on-solid`, 'var(--caomei-color-on-solid)', `var(${css(`--app-channel-${channel}`) ? `--app-channel-${channel}` : '--app-channel-afdian'})`])
        }
        return pairs.map(([name, fg, bg]) => ({ name, ratio: contrast(fg, bg), fg, bg }))
    })
}

const report = {
    generatedAt: new Date().toISOString(),
    axe: [],
    tokenContrast: [],
    responsive: [],
    violations: 0,
}

const events = { pageErrors: [] }

async function auditPage(page, entry, meta) {
    const result = await runAxe(page)
    const violations = result.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodes: violation.nodes.length,
        targets: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
    }))
    report.violations += violations.length
    report.axe.push({ ...meta, route: entry.route, violations })
    if (violations.length) {
        process.stderr.write(`FAIL axe ${meta.theme}/${meta.locale}${entry.route}: ${JSON.stringify(violations)}\n`)
    }
}

async function auditMatrix(browser, theme, locale) {
    const en = locale === 'en'
    const text = uiText(en)
    const prefix = en ? '/en' : ''
    const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        colorScheme: theme,
        locale: en ? 'en-US' : 'zh-CN',
        reducedMotion: 'reduce',
    })
    await context.addCookies([
        { name: 'afdian_theme', value: theme, url: baseURL },
        { name: 'afdian_locale', value: en ? 'en' : 'zh-CN', url: baseURL },
    ])
    const page = await context.newPage()
    await attachMocks(page)
    page.on('pageerror', (error) => events.pageErrors.push(`${theme}/${locale}: ${error.message}`))
    const meta = { theme, locale }

    report.tokenContrast.push({ theme, locale, pairs: await (async () => {
        await page.goto(`${baseURL}${prefix || ''}/login`.replace('//login', '/login'), { waitUntil: 'networkidle' })
        await page.locator('.login-card').waitFor({ state: 'visible', timeout: 15000 })
        return collectTokenContrast(page)
    })() })

    const publicPages = [
        { route: '/login', wait: text.login, sel: '.login-card' },
        { route: '/register', wait: text.register },
        { route: '/forgot-password', wait: text.forgot },
        { route: '/reset-password?token=audit-token', wait: text.reset },
        { route: '/about', wait: text.about, public: true },
    ]
    for (const entry of publicPages) {
        await page.goto(`${baseURL}${prefix}${entry.route}`, { waitUntil: 'networkidle' })
        await page.getByText(entry.wait, { exact: false }).filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 15000 })
        await page.waitForTimeout(400)
        await auditPage(page, entry, meta)
    }

    await page.goto(`${baseURL}${prefix}/login`, { waitUntil: 'networkidle' })
    await page.locator('input[name="username"]').fill('audit')
    await page.locator('input[name="password"]').fill('password123')
    await page.getByRole('button', { name: text.loginButton, exact: true }).click()
    await page.waitForURL(`${baseURL}${prefix || '/'}`, { timeout: 15000 })
    await page.waitForLoadState('networkidle')

    const loggedPages = [
        { route: '/', wait: text.home },
        { route: '/checkout', wait: text.checkout },
        { route: '/profile', wait: text.profile },
        { route: '/orders', wait: text.orders },
        { route: '/orders/order-1', wait: text.orderNo },
        { route: '/about', wait: text.about },
        { route: '/admin/orders', wait: text.adminOrders },
        { route: '/admin/plans', wait: text.adminPlans },
        { route: '/admin/users', wait: text.adminUsers },
        { route: '/admin/verification-codes', wait: text.adminCodes },
        { route: '/admin/webhook-logs', wait: text.adminLogs },
    ]
    for (const entry of loggedPages) {
        const localized = entry.route === '/' ? (prefix || '/') : `${prefix}${entry.route}`
        await page.evaluate((to) => window.useNuxtApp?.().$router.push(to), localized)
        await page.waitForURL(`**${localized}`, { timeout: 15000 })
        await page.getByText(entry.wait, { exact: false }).filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 15000 })
        await page.waitForTimeout(350)
        await auditPage(page, { ...entry, route: localized }, meta)
    }

    await page.getByRole('navigation').count()
    await page.evaluate((to) => window.useNuxtApp?.().$router.push(to), `${prefix}/orders`)
    await page.waitForURL(`**${prefix}/orders`, { timeout: 15000 })
    await page.getByRole('button', { name: text.viewDetails }).first().click()
    await page.getByText(text.dialog, { exact: true }).first().waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(350)
    await auditPage(page, { route: `${prefix}/orders#dialog`, wait: text.dialog }, meta)
    await page.keyboard.press('Escape')
    await page.locator('.caomei-dialog__content').waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined)
    await context.close()
}

async function auditResponsive(browser) {
    const combos = [
        { name: 'mobile', width: 390, height: 844, theme: 'light', locale: 'zh-CN' },
        { name: 'tablet', width: 768, height: 1024, theme: 'dark', locale: 'en' },
    ]
    for (const combo of combos) {
        const en = combo.locale === 'en'
        const text = uiText(en)
        const prefix = en ? '/en' : ''
        const context = await browser.newContext({ viewport: { width: combo.width, height: combo.height }, colorScheme: combo.theme, locale: en ? 'en-US' : 'zh-CN', reducedMotion: 'reduce' })
        await context.addCookies([
            { name: 'afdian_theme', value: combo.theme, url: baseURL },
            { name: 'afdian_locale', value: en ? 'en' : 'zh-CN', url: baseURL },
        ])
        const page = await context.newPage()
        await attachMocks(page)
        const errors = []
        page.on('pageerror', (error) => errors.push(`pageerror:${error.message}`))
        page.on('console', (message) => {
            if (message.type() === 'error') {
                errors.push(`console:${message.text()}`)
            }
        })
        await page.goto(`${baseURL}${prefix}/login`, { waitUntil: 'networkidle' })
        await page.locator('.login-card').waitFor({ state: 'visible', timeout: 15000 })
        await page.getByRole('button', { name: text.loginButton, exact: true }).click()
        await page.waitForTimeout(300)
        const validationVisible = await page.locator('body').innerText()
        if (!/不能为空|required/i.test(validationVisible)) {
            throw new Error(`${combo.name} 登录空表单校验未显示`)
        }
        const hasOverflow = async () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
        if (await hasOverflow()) {
            throw new Error(`${combo.name} login 横向溢出`)
        }
        const routes = ['/login', '/', '/checkout', '/orders', '/profile', '/admin/orders']
        await page.locator('input[name="username"]').fill('audit')
        await page.locator('input[name="password"]').fill('password123')
        await page.getByRole('button', { name: text.loginButton, exact: true }).click()
        await page.waitForURL(`${baseURL}${prefix || '/'}`, { timeout: 15000 })
        await page.waitForLoadState('networkidle')
        for (const route of routes.slice(1)) {
            const localized = route === '/' ? (prefix || '/') : `${prefix}${route}`
            await page.evaluate((to) => window.useNuxtApp?.().$router.push(to), localized)
            await page.waitForURL(`**${localized}`, { timeout: 15000 })
            await page.waitForTimeout(350)
            if (await hasOverflow()) {
                throw new Error(`${combo.name} ${localized} 横向溢出`)
            }
        }
        const navToggle = page.locator('.app-nav-toggle')
        if (await navToggle.isVisible()) {
            await navToggle.click()
            await page.locator('.app-sidebar.is-open').waitFor({ state: 'visible', timeout: 5000 }).catch(() => undefined)
            await page.evaluate(() => document.querySelector('.app-sidebar-backdrop')?.click())
            await page.locator('.app-sidebar.is-open').waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined)
        }
        await page.evaluate((to) => window.useNuxtApp?.().$router.push(to), `${prefix}/orders`)
        await page.waitForURL(`**${prefix}/orders`, { timeout: 15000 })
        await page.getByRole('button', { name: text.viewDetails }).first().click()
        await page.getByText(text.dialog, { exact: true }).first().waitFor({ state: 'visible', timeout: 10000 })
        if (await hasOverflow()) {
            throw new Error(`${combo.name} orders dialog 横向溢出`)
        }
        await page.keyboard.press('Escape')
        if (combo.name === 'mobile') {
            await page.screenshot({ path: path.join(screenshotDir, 't4c-mobile-checkout-zh.png'), fullPage: true })
        } else {
            await page.screenshot({ path: path.join(screenshotDir, 't4c-tablet-orders-en-dark.png'), fullPage: true })
        }
        if (errors.length) {
            throw new Error(`${combo.name} 浏览器错误：${errors.join(' | ')}`)
        }
        report.responsive.push({ ...combo, routes, passed: true })
        await context.close()
    }
}

async function run() {
    const serverEntry = path.join(rootDir, '.output/server/index.mjs')
    if (!existsSync(serverEntry)) {
        throw new Error('未找到 .output/server/index.mjs，请先运行 pnpm build')
    }
    mkdirSync(screenshotDir, { recursive: true })
    const server = spawn(process.execPath, ['.output/server/index.mjs'], {
        cwd: rootDir,
        env: {
            ...process.env,
            PORT: String(port),
            HOST: '127.0.0.1',
            NODE_ENV: 'production',
            JWT_SECRET: 'a11y-audit-secret-0123456789abcdef',
            BASE_URL: baseURL,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
    })
    server.stderr.on('data', () => undefined)
    let browser
    try {
        await waitServerReady()
        browser = await chromium.launch({ executablePath: resolveBrowserExecutable(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
        for (const theme of ['light', 'dark']) {
            for (const locale of ['zh', 'en']) {
                await auditMatrix(browser, theme, locale)
                process.stdout.write(`audited axe matrix ${theme}/${locale}\n`)
            }
        }
        await auditResponsive(browser)
        const contrastFailures = report.tokenContrast.flatMap((entry) => entry.pairs.filter((pair) => pair.ratio < 4.5).map((pair) => ({ theme: entry.theme, locale: entry.locale, ...pair })))
        const output = {
            ...report,
            generatedAt: new Date().toISOString(),
            contrastFailures,
            pageErrors: events.pageErrors,
        }
        writeFileSync(path.join(artifactDir, 't4c-a11y-responsive-audit.json'), `${JSON.stringify(output, null, 2)}\n`)
        if (report.violations || contrastFailures.length || events.pageErrors.length) {
            throw new Error(`a11y 审计失败：axeViolations=${report.violations} contrast=${contrastFailures.length} pageErrors=${events.pageErrors.length}`)
        }
        process.stdout.write(`PASS a11y/contrast/responsive audit (${report.axe.length} axe scans)\n`)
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
}

run().catch((error) => {
    process.stderr.write(`${error?.stack || error}\n`)
    process.exit(1)
})
