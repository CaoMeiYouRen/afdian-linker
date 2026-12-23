import { H3Event } from 'h3'
import { normalizeRequestPath } from './path'
import { BaseRedisStore, BaseLRUStore } from './cache'
import { createLocalizedError } from './i18n'

interface RateLimitOptions {
    // 窗口时间，毫秒
    window: number
    // 最大请求次数
    max: number
    // 可选自定义计数键（例如按账号维度限流），默认按 IP + 路径
    key?: string
}

interface RateLimitStore {
    increment(key: string, window: number): Promise<number>
    reset(key: string): Promise<void>
}

// 复用 Redis Store
class RedisRateLimitStore extends BaseRedisStore implements RateLimitStore {
    async increment(key: string, window: number): Promise<number> {
        const multi = this.redis.multi()
        multi.incr(key)
        multi.pexpire(key, window)
        const results = await multi.exec()
        return results?.[0]?.[1] as number
    }

    async reset(key: string): Promise<void> {
        await this.del(key)
    }
}

// 复用 LRU Store
class LRURateLimitStore extends BaseLRUStore implements RateLimitStore {
    async increment(key: string, window: number): Promise<number> {
        const count = await this.get<number>(key) || 0
        await this.set(key, count + 1, window)
        return count + 1
    }

    async reset(key: string): Promise<void> {
        await this.del(key)
    }
}

let store: RateLimitStore = null as any

export function getStore() {
    if (store) {
        return store
    }
    if (process.env.REDIS_URL) {
        store = new RedisRateLimitStore(process.env.REDIS_URL)
        return store
    }
    store = new LRURateLimitStore()
    return store
}

export async function rateLimit(event: H3Event, options: RateLimitOptions) {
    // 仅在可信代理后信任 X-Forwarded-For；Vercel 由平台写入，可自动信任
    const trustProxy = process.env.TRUST_PROXY === 'true' || Boolean(process.env.VERCEL)
    const ip = getRequestIP(event, { xForwardedFor: trustProxy }) || 'unknown'
    // 使用归一化 pathname，避免通过 query string、编码的 ? 或尾斜杠制造独立计数桶
    const pathname = normalizeRequestPath(event.path).split(/[?#]/, 1)[0]
    const key = `ratelimit:${options.key || `${ip}:${pathname}`}`
    const $store = getStore()
    const count = await $store.increment(key, options.window)

    if (count > options.max) {
        throw createLocalizedError(event, 429, 'RATE_LIMITED', 'errors.RATE_LIMITED')
    }
}
