// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { createEmailVerifyToken, verifyEmailVerifyToken } from '@/server/utils/email-token'

const SECRET = 'test-secret'
const USER_ID = '11111111-1111-1111-1111-111111111111'
const EMAIL = 'user@example.com'

describe('createEmailVerifyToken', () => {
    it('creates a token bound to the user and email', () => {
        const token = createEmailVerifyToken(SECRET, USER_ID, EMAIL)
        expect(token).toMatch(/^[a-f0-9]{64}\.[a-f0-9]{64}$/)
        expect(verifyEmailVerifyToken(SECRET, token, USER_ID, EMAIL)).toBe(true)
    })

    it('creates a different token on each call', () => {
        expect(createEmailVerifyToken(SECRET, USER_ID, EMAIL))
            .not.toBe(createEmailVerifyToken(SECRET, USER_ID, EMAIL))
    })
})

describe('verifyEmailVerifyToken', () => {
    it('rejects a token issued for a different email', () => {
        const token = createEmailVerifyToken(SECRET, USER_ID, 'old@example.com')
        expect(verifyEmailVerifyToken(SECRET, token, USER_ID, EMAIL)).toBe(false)
    })

    it('rejects a token issued for a different user', () => {
        const token = createEmailVerifyToken(SECRET, USER_ID, EMAIL)
        expect(verifyEmailVerifyToken(SECRET, token, '22222222-2222-2222-2222-222222222222', EMAIL)).toBe(false)
    })

    it('rejects a token signed with a different secret', () => {
        const token = createEmailVerifyToken(SECRET, USER_ID, EMAIL)
        expect(verifyEmailVerifyToken('other-secret', token, USER_ID, EMAIL)).toBe(false)
    })

    it('rejects a tampered signature', () => {
        const token = createEmailVerifyToken(SECRET, USER_ID, EMAIL)
        const [random, signature = ''] = token.split('.')
        const tampered = `${random}.${signature.slice(0, -1)}${signature.endsWith('0') ? '1' : '0'}`
        expect(verifyEmailVerifyToken(SECRET, tampered, USER_ID, EMAIL)).toBe(false)
    })

    it('rejects malformed tokens', () => {
        expect(verifyEmailVerifyToken(SECRET, '', USER_ID, EMAIL)).toBe(false)
        expect(verifyEmailVerifyToken(SECRET, 'no-separator', USER_ID, EMAIL)).toBe(false)
        expect(verifyEmailVerifyToken(SECRET, '.signature', USER_ID, EMAIL)).toBe(false)
        expect(verifyEmailVerifyToken(SECRET, 'random.', USER_ID, EMAIL)).toBe(false)
    })

    it('rejects the legacy unbound hex token', () => {
        // 旧版本只生成随机 hex，没有邮箱绑定，升级后应要求重新获取
        expect(verifyEmailVerifyToken(SECRET, 'a'.repeat(64), USER_ID, EMAIL)).toBe(false)
    })
})
