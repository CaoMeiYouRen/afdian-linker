import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'
import { setTimeout as sleep } from 'node:timers/promises'
import playwright from 'playwright-core'

const { chromium } = playwright

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const baselineDir = path.join(rootDir, 'tests/visual/__screenshots__')
const resultDir = path.join(rootDir, 'test-results/visual')
const port = Number(process.env.VISUAL_PORT || 3103)
const baseURL = `http://127.0.0.1:${port}`
const update = process.argv.includes('--update')
const grepArg = process.argv.find((arg) => arg.startsWith('--grep='))
const grep = grepArg ? grepArg.slice('--grep='.length) : ''
const casesArg = process.argv.find((arg) => arg.startsWith('--cases='))
const cases = casesArg
    ? casesArg.slice('--cases='.length).split(',').map((name) => name.trim()).filter(Boolean)
    : []
const allCaseNames = [
    'login', 'login-mobile', 'register', 'forgot-password', 'reset-password', 'about-public',
    'home', 'checkout', 'profile', 'orders', 'orders-dialog', 'order-detail', 'about',
    'admin-orders', 'admin-plans', 'admin-users', 'admin-verification-codes', 'admin-webhook-logs',
]
for (const name of cases) {
    if (!allCaseNames.includes(name)) {
        throw new Error(`未知的 --cases 用例：${name}（可选：${allCaseNames.join(', ')}）`)
    }
}
const themeArg = process.argv.find((arg) => arg.startsWith('--theme='))
const theme = (themeArg ? themeArg.slice('--theme='.length) : (process.env.VISUAL_THEME || 'light')).trim().toLowerCase()
if (theme !== 'light' && theme !== 'dark') {
    throw new Error(`不支持的主题参数：${theme}（可选 light / dark）`)
}
const localeArg = process.argv.find((arg) => arg.startsWith('--locale='))
const locale = (localeArg ? localeArg.slice('--locale='.length) : (process.env.VISUAL_LOCALE || 'zh-CN')).trim() || 'zh-CN'
const localeSuffix = locale === 'zh-CN' ? '' : `-${locale.split('-')[0].toLowerCase()}`
const baselineSuffix = `${localeSuffix}${theme === 'dark' ? '-dark' : ''}`
const colorScheme = theme === 'dark' ? 'dark' : 'light'
const isEnglish = locale.toLowerCase() === 'en' || locale.toLowerCase().startsWith('en-')
const localePrefix = isEnglish ? '/en' : ''

function localizedRoute(route) {
    if (!localePrefix) {
        return route
    }
    return route === '/' ? localePrefix : `${localePrefix}${route}`
}

const uiText = isEnglish
    ? {
        login: 'Sign in',
        register: 'Sign up',
        forgotPassword: 'Forgot password',
        resetPassword: 'Reset password',
        about: 'About afdian-linker',
        homeWelcome: 'Welcome to Afdian Linker',
        checkout: 'Support Our Work',
        profile: 'Profile',
        orders: 'My Orders',
        ordersDialog: 'Order Details',
        orderNo: 'Order No.',
        viewDetails: 'View order details',
        viewOrder: 'View Order',
        adminOrders: 'Recent Orders',
        adminPlans: 'Plans',
        adminUsers: 'User Management',
        adminCodes: 'Verification Codes',
        adminWebhookLogs: 'Webhook Logs',
        loginButton: 'Sign in',
    }
    : {
        login: '登录',
        register: '注册',
        forgotPassword: '找回密码',
        resetPassword: '重置密码',
        about: '关于 afdian-linker',
        homeWelcome: '欢迎使用爱发电助手',
        checkout: '支持我们的工作',
        profile: '个人资料',
        orders: '我的订单',
        ordersDialog: '订单详情',
        orderNo: '订单号',
        viewDetails: '查看订单详情',
        viewOrder: '查看订单',
        adminOrders: '最近订单',
        adminPlans: '方案列表',
        adminUsers: '用户管理',
        adminCodes: '验证码列表',
        adminWebhookLogs: 'Webhook日志',
        loginButton: '登录',
    }
const maxDiffPixels = 100
const channelThreshold = 16

function writeOut(text) {
    process.stdout.write(`${text}\n`)
}

function writeErr(text) {
    process.stderr.write(`${text}\n`)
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
        const candidates = readdirSync(cacheDir)
            .filter((name) => /^chromium-\d+$/.test(name))
            .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
            .map((name) => path.join(cacheDir, name, 'chrome-linux64/chrome'))
            .filter((candidate) => existsSync(candidate))
        if (candidates.length) {
            return candidates[0]
        }
    }
    throw new Error('未找到 Chromium 可执行文件；请设置 VISUAL_CHROMIUM_EXECUTABLE 或安装 Playwright Chromium')
}

function decodePng(buffer) {
    const signature = buffer.subarray(0, 8).toString('hex')
    if (signature !== '89504e470d0a1a0a') {
        throw new Error('不是合法 PNG')
    }
    let offset = 8
    let width = 0
    let height = 0
    let bitDepth = 0
    let colorType = 0
    let interlace = 0
    const idatChunks = []
    while (offset < buffer.length) {
        const length = buffer.readUInt32BE(offset)
        const type = buffer.toString('ascii', offset + 4, offset + 8)
        const data = buffer.subarray(offset + 8, offset + 8 + length)
        if (type === 'IHDR') {
            width = data.readUInt32BE(0)
            height = data.readUInt32BE(4)
            bitDepth = data[8]
            colorType = data[9]
            interlace = data[12]
        } else if (type === 'IDAT') {
            idatChunks.push(data)
        } else if (type === 'IEND') {
            break
        }
        offset += length + 12
    }
    if (bitDepth !== 8 || interlace !== 0) {
        throw new Error(`不支持的 PNG 格式：bitDepth=${bitDepth}, interlace=${interlace}`)
    }
    const channelMap = { '0': 1, '2': 3, '4': 2, '6': 4 }
    const channels = channelMap[colorType]
    if (!channels) {
        throw new Error(`不支持的 PNG 颜色类型：${colorType}`)
    }
    const raw = inflateSync(Buffer.concat(idatChunks))
    const stride = width * channels
    const pixels = Buffer.alloc(stride * height)
    let offsetRaw = 0
    for (let y = 0; y < height; y += 1) {
        const filter = raw[offsetRaw]
        offsetRaw += 1
        const rowStart = y * stride
        for (let x = 0; x < stride; x += 1) {
            const byte = raw[offsetRaw + x]
            const left = x >= channels ? pixels[rowStart + x - channels] : 0
            const up = y > 0 ? pixels[rowStart - stride + x] : 0
            const upLeft = y > 0 && x >= channels ? pixels[rowStart - stride + x - channels] : 0
            let value = byte
            if (filter === 1) {
                value = (byte + left) & 0xff
            } else if (filter === 2) {
                value = (byte + up) & 0xff
            } else if (filter === 3) {
                value = (byte + Math.floor((left + up) / 2)) & 0xff
            } else if (filter === 4) {
                const p = left + up - upLeft
                const pa = Math.abs(p - left)
                const pb = Math.abs(p - up)
                const pc = Math.abs(p - upLeft)
                let paeth = upLeft
                if (pa <= pb && pa <= pc) {
                    paeth = left
                } else if (pb <= pc) {
                    paeth = up
                }
                value = (byte + paeth) & 0xff
            } else if (filter !== 0) {
                throw new Error(`不支持的 PNG filter：${filter}`)
            }
            pixels[rowStart + x] = value
        }
        offsetRaw += stride
    }
    return { width, height, channels, pixels }
}

function comparePng(baselineBuffer, actualBuffer) {
    const baseline = decodePng(baselineBuffer)
    const actual = decodePng(actualBuffer)
    if (baseline.width !== actual.width || baseline.height !== actual.height) {
        return {
            ok: false,
            reason: `尺寸不同 baseline=${baseline.width}x${baseline.height} actual=${actual.width}x${actual.height}`,
            diffPixels: Number.POSITIVE_INFINITY,
            totalPixels: actual.width * actual.height,
        }
    }
    let diffPixels = 0
    const pixels = baseline.width * baseline.height
    for (let index = 0; index < pixels; index += 1) {
        const baseOffset = index * baseline.channels
        const actualOffset = index * actual.channels
        let maxDelta = 0
        for (let channel = 0; channel < Math.min(3, baseline.channels, actual.channels); channel += 1) {
            maxDelta = Math.max(maxDelta, Math.abs(baseline.pixels[baseOffset + channel] - actual.pixels[actualOffset + channel]))
        }
        if (baseline.channels === 4 && actual.channels === 4) {
            maxDelta = Math.max(maxDelta, Math.abs(baseline.pixels[baseOffset + 3] - actual.pixels[actualOffset + 3]))
        }
        if (maxDelta > channelThreshold) {
            diffPixels += 1
        }
    }
    return {
        ok: diffPixels <= maxDiffPixels,
        reason: diffPixels > maxDiffPixels ? `diffPixels=${diffPixels} 超过预算 ${maxDiffPixels}` : '',
        diffPixels,
        totalPixels: pixels,
    }
}

const visualUser = {
    id: '11111111-1111-4111-8111-111111111111',
    username: 'visual_admin',
    nickname: '视觉管理员',
    email: 'visual@example.com',
    role: 'ADMIN',
    initialPassword: false,
    initialEmail: false,
    emailVerified: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
}

const visualPlan = {
    id: 'plan-1',
    paymentChannel: 'afdian',
    channelPlanId: 'channel-plan-1',
    title: '月度支持',
    amount: '10.00',
    currency: 'CNY',
    productType: 0,
    month: 1,
    showAmount: '12.00',
    discount: '8.33',
    description: '支持项目持续开发',
    enabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
}

const visualOrder = {
    id: 'order-1',
    paymentChannel: 'afdian',
    channelOrderId: 'channel-order-1',
    customOrderId: 'afdian-order-1',
    status: 'PAID',
    amount: '10.00',
    currency: 'CNY',
    userId: visualUser.id,
    planId: visualPlan.id,
    plan: visualPlan,
    user: {
        id: visualUser.id,
        username: visualUser.username,
        nickname: visualUser.nickname,
        email: visualUser.email,
    },
    createdAt: '2026-01-03T00:00:00.000Z',
    updatedAt: '2026-01-04T00:00:00.000Z',
}

const visualPagination = {
    currentPage: 1,
    perPage: 20,
    totalPages: 1,
    totalItems: 1,
}

function paginated(items) {
    return {
        statusCode: 200,
        statusMessage: 'OK',
        message: 'ok',
        data: { items, pagination: visualPagination },
    }
}

function apiResponse(pathname) {
    if (pathname === '/api/user/info') {
        return { statusCode: 200, statusMessage: 'OK', message: '登录成功', data: visualUser }
    }
    if (pathname === '/api/auth/login') {
        return {
            statusCode: 200,
            statusMessage: 'OK',
            message: 'ok',
            data: {
                requirePasswordChange: false,
                requireEmailChange: false,
                requireEmailVerification: false,
            },
        }
    }
    if (pathname === '/api/auth/auth0-connections') {
        return { statusCode: 200, data: { connections: [] } }
    }
    if (pathname === '/api/auth/oauth-config') {
        return { statusCode: 200, data: { enabled: false, providerName: 'OAuth' } }
    }
    if (pathname === '/api/plans') {
        return paginated([visualPlan])
    }
    if (pathname === '/api/orders') {
        return paginated([visualOrder])
    }
    if (pathname === `/api/orders/${visualOrder.id}`) {
        return { statusCode: 200, statusMessage: 'OK', message: 'ok', data: { order: visualOrder } }
    }
    if (pathname === '/api/admin/orders') {
        return paginated([visualOrder])
    }
    if (pathname === '/api/admin/plans') {
        return paginated([visualPlan])
    }
    if (pathname === '/api/admin/users') {
        return paginated([visualUser])
    }
    if (pathname === '/api/admin/verification-codes') {
        return paginated([{
            id: 'code-1',
            code: 'abc123',
            type: 'email_verify',
            used: false,
            expiresAt: '2026-01-05T00:00:00.000Z',
            createdAt: '2026-01-01T00:00:00.000Z',
            userId: visualUser.id,
            user: visualUser,
        }])
    }
    if (pathname === '/api/admin/webhook-logs') {
        return paginated([{
            id: 'log-1',
            payload: {
                ec: 200,
                data: {
                    order: {
                        custom_order_id: 'afdian-order-1',
                        status: 2,
                    },
                },
            },
            createdAt: '2026-01-03T00:00:00.000Z',
            updatedAt: '2026-01-03T00:00:00.000Z',
        }])
    }
    return { statusCode: 200, statusMessage: 'OK', message: 'ok', data: null }
}

const disableAnimationsCss = `
*, *::before, *::after {
    animation-duration: 0s !important;
    animation-delay: 0s !important;
    transition-duration: 0s !important;
    transition-delay: 0s !important;
    caret-color: transparent !important;
}
`

async function stabilize(page) {
    await page.evaluate(() => document.fonts?.ready)
    await page.waitForTimeout(250)
    await page.addStyleTag({ content: disableAnimationsCss })
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(150)
}

async function stableScreenshot(page, options = {}, label = '') {
    const screenshotOptions = {
        fullPage: true,
        animations: 'disabled',
        caret: 'hide',
        ...options,
    }
    let lastBuffer = null
    for (let attempt = 0; attempt < 12; attempt += 1) {
        const buffer = await page.screenshot(screenshotOptions)
        if (lastBuffer && buffer.equals(lastBuffer)) {
            return buffer
        }
        lastBuffer = buffer
        await sleep(120)
    }
    writeErr(`WARN ${label || 'screenshot'}: 连续两帧未在 12 次尝试内收敛，返回最后一帧；请检查页面动态内容或稳定性`)
    return lastBuffer
}

function matches(name) {
    if (cases.length) {
        return cases.includes(name)
    }
    if (!grep) {
        return true
    }
    return name.includes(grep) || `${name}${baselineSuffix}`.includes(grep)
}

function anyMatches(names) {
    return names.some((name) => matches(name))
}

const captures = []

async function capturePage(page, name, options = {}) {
    if (!matches(name)) {
        return
    }
    const captureName = `${name}${baselineSuffix}`
    await stabilize(page)
    const buffer = await stableScreenshot(page, options, captureName)
    captures.push({ name: captureName, buffer })
    writeOut(`captured ${captureName} (${buffer.length} bytes)`)
}

async function attachApiMocks(page) {
    await page.route('**/api/**', async (route) => {
        const url = new URL(route.request().url())
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(apiResponse(url.pathname)),
        })
    })
}

async function verifyThemeTokens(browser) {
    for (const scheme of ['light', 'dark']) {
        const context = await browser.newContext({
            viewport: { width: 1440, height: 900 },
            deviceScaleFactor: 1,
            locale: 'zh-CN',
            timezoneId: 'Asia/Shanghai',
            colorScheme: scheme,
            reducedMotion: 'reduce',
        })
        const page = await context.newPage()
        await attachApiMocks(page)
        await page.goto(`${baseURL}/login`, { waitUntil: 'networkidle' })
        await page.locator('.login-card').waitFor({ state: 'visible', timeout: 15000 })
        await page.waitForTimeout(200)
        const values = await page.evaluate(() => {
            const root = document.documentElement
            const style = getComputedStyle(root)
            return {
                scheme: root.getAttribute('data-scheme'),
                className: root.className,
                primary: style.getPropertyValue('--caomei-color-primary').trim().toLowerCase(),
                primaryForeground: style.getPropertyValue('--caomei-color-primary-foreground').trim().toLowerCase(),
                radius: style.getPropertyValue('--caomei-radius-md').trim(),
                font: style.getPropertyValue('--caomei-font-sans').trim(),
            }
        })
        const expected = scheme === 'dark'
            ? { primary: '#60a5fa', primaryForeground: '#0b0b0d' }
            : { primary: '#1976d2', primaryForeground: '#fff' }
        if (values.scheme !== 'auto' || values.className !== ''
            || values.primary !== expected.primary
            || values.primaryForeground !== expected.primaryForeground
            || values.radius !== '4px'
            || !values.font.toLowerCase().includes('roboto')) {
            throw new Error(`主题 token 断言失败（auto + 系统${scheme}）：${JSON.stringify(values)}`)
        }
        await context.close()
    }
    writeOut('PASS theme tokens (auto light/dark)')
}

async function waitServerReady() {
    for (let attempt = 0; attempt < 120; attempt += 1) {
        try {
            const response = await fetch(`${baseURL}/api/health`)
            if (response.ok) {
                return
            }
        } catch {
            // 服务尚未监听，继续等待
        }
        await sleep(500)
    }
    throw new Error(`服务在 ${baseURL} 未能按时启动`)
}

async function capturePublicPage(page, name, route, waitText) {
    if (!matches(name)) {
        return
    }
    await page.goto(`${baseURL}${route}`, { waitUntil: 'networkidle' })
    if (waitText) {
        await page.getByText(waitText, { exact: false }).first().waitFor({ state: 'visible', timeout: 15000 })
    }
    await page.waitForTimeout(400)
    await capturePage(page, name)
}

async function openDrawer(page) {
    const activeDrawer = page.locator('.app-sidebar.is-open')
    if (await activeDrawer.count()) {
        return
    }
    await page.locator('.app-nav-toggle').click()
    await activeDrawer.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(500)
}

async function navigateSidebar(page, route, waitText) {
    await openDrawer(page)
    const localized = localizedRoute(route)
    await page.locator(`a[href="${localized}"]`).click()
    await page.waitForURL(`**${localized}`, { timeout: 15000 })
    if (waitText) {
        await page.getByText(waitText, { exact: false }).first().waitFor({ state: 'visible', timeout: 15000 })
    }
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(400)
}

async function loginAsAdmin(page) {
    await page.goto(`${baseURL}${localizedRoute('/login')}`, { waitUntil: 'networkidle' })
    await page.locator('input[name="username"]').fill('visual_admin')
    await page.locator('input[name="password"]').fill('visual-password')
    await page.getByRole('button', { name: uiText.loginButton, exact: true }).click()
    await page.waitForURL(`${baseURL}${localizedRoute('/')}`, { timeout: 15000 })
    await page.waitForLoadState('networkidle')
    // 等待登录成功的 caomei-ui Toast（duration=3000）消失，避免 Toast 进入基线。
    await page.locator('.caomei-toast').waitFor({ state: 'detached', timeout: 8000 }).catch(() => {})
}

async function captureAuthenticatedPages(page) {
    const authPageNames = [
        'home',
        'checkout',
        'profile',
        'orders',
        'orders-dialog',
        'order-detail',
        'about',
        'admin-orders',
        'admin-plans',
        'admin-users',
        'admin-verification-codes',
        'admin-webhook-logs',
    ]
    if (!anyMatches(authPageNames)) {
        return
    }
    await loginAsAdmin(page)
    await openDrawer(page)
    if (matches('home')) {
        await page.getByText(uiText.homeWelcome, { exact: false }).first().waitFor({ state: 'visible', timeout: 15000 })
        await capturePage(page, 'home')
    }
    if (matches('checkout')) {
        await navigateSidebar(page, '/checkout', uiText.checkout)
        await capturePage(page, 'checkout')
    }
    if (matches('profile')) {
        await navigateSidebar(page, '/profile', uiText.profile)
        await capturePage(page, 'profile')
    }
    if (anyMatches(['orders', 'orders-dialog', 'order-detail'])) {
        await navigateSidebar(page, '/orders', uiText.orders)
        if (matches('orders')) {
            await capturePage(page, 'orders')
        }
        if (anyMatches(['orders-dialog', 'order-detail'])) {
            await page.getByRole('button', { name: uiText.viewDetails }).first().click()
            await page.getByText(uiText.ordersDialog, { exact: true }).first().waitFor({ state: 'visible', timeout: 10000 })
            await page.waitForTimeout(400)
            if (matches('orders-dialog')) {
                await capturePage(page, 'orders-dialog', { fullPage: false })
            }
            if (matches('order-detail')) {
                await page.getByRole('button', { name: uiText.viewOrder, exact: true }).click()
                await page.waitForURL(`**${localizedRoute('/orders/order-1')}`, { timeout: 10000 })
                await page.getByText(uiText.orderNo, { exact: true }).first().waitFor({ state: 'visible', timeout: 10000 })
                await page.waitForLoadState('networkidle')
                await page.waitForTimeout(400)
                await capturePage(page, 'order-detail')
            } else {
                await page.keyboard.press('Escape')
                await page.locator('.caomei-dialog__content').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
                await page.waitForTimeout(200)
            }
        }
    }
    if (matches('about')) {
        await navigateSidebar(page, '/about', uiText.about)
        await capturePage(page, 'about')
    }
    const adminPages = [
        ['admin-orders', '/admin/orders', uiText.adminOrders],
        ['admin-plans', '/admin/plans', uiText.adminPlans],
        ['admin-users', '/admin/users', uiText.adminUsers],
        ['admin-verification-codes', '/admin/verification-codes', uiText.adminCodes],
        ['admin-webhook-logs', '/admin/webhook-logs', uiText.adminWebhookLogs],
    ]
    for (const [name, route, waitText] of adminPages) {
        if (!matches(name)) {
            continue
        }
        await navigateSidebar(page, route, waitText)
        await capturePage(page, name)
    }
}

async function run() {
    const serverEntry = path.join(rootDir, '.output/server/index.mjs')
    if (!existsSync(serverEntry)) {
        throw new Error('未找到 .output/server/index.mjs，请先运行 pnpm build')
    }
    const browserExecutable = resolveBrowserExecutable()
    const server = spawn(process.execPath, ['.output/server/index.mjs'], {
        cwd: rootDir,
        env: {
            ...process.env,
            PORT: String(port),
            HOST: '127.0.0.1',
            NODE_ENV: 'production',
            JWT_SECRET: 'visual-baseline-secret-0123456789abcdef',
            BASE_URL: baseURL,
            TZ: 'Asia/Shanghai',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
    })
    server.stdout.on('data', (chunk) => writeOut(`[server] ${String(chunk).trim()}`))
    server.stderr.on('data', (chunk) => writeErr(`[server:err] ${String(chunk).trim()}`))
    let browser
    try {
        await waitServerReady()
        writeOut(`visual server ready at ${baseURL}`)
        browser = await chromium.launch({
            executablePath: browserExecutable,
            headless: true,
            args: ['--no-sandbox', '--disable-dev-shm-usage'],
        })
        writeOut(`chromium executable: ${browserExecutable}`)
        writeOut(`visual theme=${theme} locale=${locale}`)
        await verifyThemeTokens(browser)
        const context = await browser.newContext({
            viewport: { width: 1440, height: 900 },
            deviceScaleFactor: 1,
            locale,
            timezoneId: 'Asia/Shanghai',
            colorScheme,
            reducedMotion: 'reduce',
        })
        if (theme === 'dark') {
            await context.addCookies([{ name: 'afdian_theme', value: 'dark', url: baseURL }])
        }
        if (isEnglish) {
            await context.addCookies([{ name: 'afdian_locale', value: 'en', url: baseURL }])
        }
        const page = await context.newPage()
        const pageErrors = []
        page.on('pageerror', (error) => {
            pageErrors.push(error.message)
            writeErr(`[pageerror] ${error.message}`)
        })
        await attachApiMocks(page)
        await capturePublicPage(page, 'login', localizedRoute('/login'), uiText.login)
        await capturePublicPage(page, 'register', localizedRoute('/register'), uiText.register)
        await capturePublicPage(page, 'forgot-password', localizedRoute('/forgot-password'), uiText.forgotPassword)
        await capturePublicPage(page, 'reset-password', `${localizedRoute('/reset-password')}?token=visual-token`, uiText.resetPassword)
        await capturePublicPage(page, 'about-public', localizedRoute('/about'), uiText.about)
        if (matches('login-mobile')) {
            const mobileContext = await browser.newContext({
                viewport: { width: 390, height: 844 },
                deviceScaleFactor: 1,
                locale,
                timezoneId: 'Asia/Shanghai',
                colorScheme,
                reducedMotion: 'reduce',
            })
            if (theme === 'dark') {
                await mobileContext.addCookies([{ name: 'afdian_theme', value: 'dark', url: baseURL }])
            }
            if (isEnglish) {
                await mobileContext.addCookies([{ name: 'afdian_locale', value: 'en', url: baseURL }])
            }
            const mobilePage = await mobileContext.newPage()
            await attachApiMocks(mobilePage)
            await capturePublicPage(mobilePage, 'login-mobile', localizedRoute('/login'), uiText.login)
            await mobileContext.close()
        }
        await captureAuthenticatedPages(page)
        if (pageErrors.length) {
            throw new Error(`页面脚本错误：${pageErrors.join('; ')}`)
        }
        await context.close()
    } finally {
        if (browser) {
            await browser.close()
        }
        server.kill('SIGTERM')
    }
    if (!captures.length) {
        throw new Error('没有匹配到任何视觉基线用例')
    }
    if (update) {
        mkdirSync(baselineDir, { recursive: true })
        for (const capture of captures) {
            writeFileSync(path.join(baselineDir, `${capture.name}.png`), capture.buffer)
        }
        writeOut(`updated ${captures.length} baseline files in ${path.relative(rootDir, baselineDir)}`)
        return
    }
    mkdirSync(resultDir, { recursive: true })
    let failed = 0
    for (const capture of captures) {
        const baselinePath = path.join(baselineDir, `${capture.name}.png`)
        if (!existsSync(baselinePath)) {
            failed += 1
            writeErr(`FAIL ${capture.name}: baseline missing (${path.relative(rootDir, baselinePath)})`)
            continue
        }
        const comparison = comparePng(readFileSync(baselinePath), capture.buffer)
        if (comparison.ok) {
            writeOut(`PASS ${capture.name} (diffPixels=${comparison.diffPixels}/${comparison.totalPixels})`)
        } else {
            failed += 1
            const actualPath = path.join(resultDir, `${capture.name}.actual.png`)
            writeFileSync(actualPath, capture.buffer)
            writeErr(`FAIL ${capture.name}: ${comparison.reason}; actual=${path.relative(rootDir, actualPath)}`)
        }
    }
    if (failed) {
        throw new Error(`${failed}/${captures.length} 视觉基线比对失败`)
    }
    writeOut(`visual baseline passed: ${captures.length} captures`)
}

run().catch((error) => {
    writeErr(error?.stack || String(error))
    process.exit(1)
})
