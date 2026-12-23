// @vitest-environment node

import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import zhCNRaw from '../../i18n/locales/zh-CN.json?raw'
import enUSRaw from '../../i18n/locales/en-US.json?raw'
import { zhCNMessages, enUSMessages } from '@/server/utils/i18n-messages'

const rootDir = path.resolve(import.meta.dirname, '../..')
const zhCN = JSON.parse(zhCNRaw)
const enUS = JSON.parse(enUSRaw)

function flattenMessages(value: unknown, prefix = '', output: Record<string, string> = {}) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
        for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
            flattenMessages(child, prefix ? `${prefix}.${key}` : key, output)
        }
        return output
    }
    output[prefix] = String(value)
    return output
}

function collectSourceFiles(dir: string): string[] {
    const full = path.join(rootDir, dir)
    const files: string[] = []
    for (const entry of readdirSync(full)) {
        const relative = path.join(dir, entry)
        const target = path.join(rootDir, relative)
        if (statSync(target).isDirectory()) {
            files.push(...collectSourceFiles(relative))
        } else if (/\.(vue|ts)$/.test(entry)) {
            files.push(relative)
        }
    }
    return files
}

function findHardcodedCjk(relativePath: string): string[] {
    const content = readFileSync(path.join(rootDir, relativePath), 'utf8')
    const hits: string[] = []
    let inStyle = false
    content.split(/\r?\n/).forEach((line, index) => {
        const trimmed = line.trim()
        if (trimmed.startsWith('<style')) {
            inStyle = true
        }
        if (trimmed.startsWith('</style>')) {
            inStyle = false
            return
        }
        if (inStyle) {
            return
        }
        if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('<!--')) {
            return
        }
        if (trimmed.includes('console.')) {
            return
        }
        const withoutTrailingComment = line.replace(/\s\/\/.*$/, '').replace(/\)\/\/.*$/, '')
        if (/[\u4e00-\u9fff]/.test(withoutTrailingComment)) {
            hits.push(`${relativePath}:${index + 1}: ${trimmed.slice(0, 100)}`)
        }
    })
    return hits
}

describe('i18n 消息资源门禁', () => {
    it('zh-CN/en-US 键值完全一致且与服务端消息副本一致', () => {
        const zhFlat = flattenMessages(zhCN)
        const enFlat = flattenMessages(enUS)
        const serverZh = flattenMessages(zhCNMessages)
        const serverEn = flattenMessages(enUSMessages)

        expect(Object.keys(zhFlat).sort()).toEqual(Object.keys(enFlat).sort())
        expect(Object.keys(zhFlat).length).toBeGreaterThan(100)
        expect(serverZh).toEqual(zhFlat)
        expect(serverEn).toEqual(enFlat)
        for (const [key, value] of Object.entries({ ...zhFlat, ...enFlat })) {
            expect(value.trim(), `empty message: ${key}`).not.toBe('')
        }
        expect(zhFlat['email.verifySubject']).toBe('邮箱验证')
        expect(enFlat['email.verifySubject']).toBe('Verify your email')
    })

    it('前端与 API 源码无未本地化硬编码中文（注释/日志/已登记内部文件除外）', () => {
        const allowlist = new Set([
            'server/utils/push.ts', // 推送配置日志
            'server/utils/database.ts', // 初始化日志与管理员种子昵称
            'server/utils/i18n-messages.ts', // 生成的服务端消息副本
        ])
        const rootFiles = ['app.vue', 'error.vue']
        const dirs = ['pages', 'components', 'layouts', 'composables', 'utils', 'middleware', 'stores', 'plugins', 'server/api', 'server/middleware', 'server/plugins', 'server/utils']
        const files = [
            ...rootFiles,
            ...dirs.flatMap((dir) => collectSourceFiles(dir)),
        ]
        const hits = files
            .filter((file) => !allowlist.has(file))
            .flatMap((file) => findHardcodedCjk(file))

        expect(hits).toEqual([])
    })
})
