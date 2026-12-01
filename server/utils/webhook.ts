import { createHash, timingSafeEqual } from 'crypto'

/**
 * 校验 Webhook Token。
 *
 * 未配置 token、未提供 token 或类型不正确时一律返回 false（fail-closed），
 * 并使用 SHA-256 + timingSafeEqual 避免长度差异与恒定时间比较问题。
 */
export function isValidWebhookToken(expected: string | undefined | null, provided: unknown): boolean {
    if (!expected || typeof provided !== 'string' || !provided) {
        return false
    }
    const expectedHash = createHash('sha256').update(expected).digest()
    const providedHash = createHash('sha256').update(provided).digest()
    return timingSafeEqual(expectedHash, providedHash)
}
