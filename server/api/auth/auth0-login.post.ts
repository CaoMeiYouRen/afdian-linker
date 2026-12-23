import crypto from 'crypto'
import { readBody } from 'h3'
import jwt from 'jsonwebtoken'
import { JwksClient } from 'jwks-rsa'
import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User, UserRole } from '@/server/entities/user'
import { createApiResponse } from '@/server/types/api'
import { createSyntheticEmail, getVerifiedOAuthEmail } from '@/server/utils/oauth'
import { linkExternalAuthAccount, setAuthSession } from '@/server/utils/session'
import { isUserBanned } from '@/server/utils/auth-session'
import { assertSameOrigin } from '@/server/utils/request'
import { createLocalizedError, createLocalizedValidationError, translateServer } from '@/server/utils/i18n'
import type { JwtPayload } from '@/server/types/auth0'

const AUTH0_DOMAIN = process.env.VITE_AUTH0_DOMAIN || ''
const AUTH0_CLIENT_ID = process.env.VITE_AUTH0_CLIENT_ID || ''
const AUTH0_ISSUER = AUTH0_DOMAIN ? `https://${AUTH0_DOMAIN}/` : ''

const jwksClient = new JwksClient({
    jwksUri: `https://${AUTH0_DOMAIN}/.well-known/jwks.json`,
    cache: true,
    rateLimit: true,
    jwksRequestsPerMinute: 10,
})

async function getSigningKey(kid: string): Promise<string> {
    const key = await jwksClient.getSigningKey(kid)
    return key.getPublicKey()
}

/**
 *
 * 校验 auth0 jwt
 * @author CaoMeiYouRen
 * @date 2024-10-14
 * @export
 * @param token
 */
export async function validateJwt(token: string): Promise<any> {
    const decodedToken = jwt.decode(token, { complete: true })
    if (!decodedToken) {
        throw new Error('Invalid token')
    }

    const kid = decodedToken.header.kid || ''
    const publicKey = await getSigningKey(kid)

    return new Promise((resolve, reject) => {
        jwt.verify(token, publicKey, {
            algorithms: ['RS256'],
            // 限制 token 必须由当前租户签发、且面向当前 SPA 客户端，避免跨应用 token 复用
            audience: AUTH0_CLIENT_ID,
            issuer: AUTH0_ISSUER,
        }, (err, decoded) => {
            if (err) {
                reject(err)
                return
            }
            resolve(decoded)
        })
    })
}

const schema = z.object({
    token: z.string({ error: 'errors.AUTH_MISSING_TOKEN' }).min(1, 'errors.AUTH_MISSING_TOKEN').max(2048, 'validation.auth0TokenTooLong'),
})

export default defineEventHandler(async (event) => {
    try {
        assertSameOrigin(event)
        if (!AUTH0_DOMAIN || !AUTH0_CLIENT_ID) {
            throw createLocalizedError(event, 503, 'AUTH_AUTH0_NOT_CONFIGURED', 'errors.AUTH_AUTH0_NOT_CONFIGURED')
        }
        const { token } = schema.parse(await readBody(event))
        if (!token) {
            throw createLocalizedError(event, 400, 'AUTH_MISSING_TOKEN', 'errors.AUTH_MISSING_TOKEN')
        }

        // 验证 Auth0 的 id_token 或 access_token
        let payload: JwtPayload
        try {
            payload = await validateJwt(token)
        } catch (error) {
            console.error('校验 Auth0 token 失败:', error)
            throw createLocalizedError(event, 401, 'AUTH_INVALID_AUTH0_IDENTITY', 'errors.AUTH_INVALID_AUTH0_IDENTITY')
        }
        if (!payload.sub) {
            throw createLocalizedError(event, 401, 'AUTH_INVALID_AUTH0_IDENTITY', 'errors.AUTH_INVALID_AUTH0_IDENTITY')
        }

        // decoded.sub 作为唯一标识
        const dataSource = await getDataSource()
        const userRepo = dataSource.getRepository(User)

        // 只有 Auth0 明确验证过的邮箱才可用于匹配/绑定已有账号
        // 未验证邮箱可能属于他人，直接绑定会造成账号接管
        const verifiedEmail = getVerifiedOAuthEmail({
            email: payload.email,
            email_verified: payload.email_verified,
        })

        // 仅按 auth0Id 查找；已验证邮箱才允许匹配已有账号
        let user = await userRepo.findOneBy({ auth0Id: payload.sub })
        if (!user && verifiedEmail) {
            user = await userRepo.findOneBy({ email: verifiedEmail })
        }

        if (!user) {
            // 注册新用户
            user = userRepo.create({
                auth0Id: payload.sub,
                // 未验证邮箱不能写入账号邮箱，使用占位邮箱避免占用/冒用他人邮箱
                email: verifiedEmail || createSyntheticEmail('auth0', payload.sub, 'auth0.local'),
                username: payload.name || payload.nickname || payload.email || payload.sub,
                nickname: payload.nickname || payload.name || verifiedEmail || translateServer(event, 'common.user'),
                emailVerified: !!verifiedEmail,
                initialEmail: !verifiedEmail,
                initialPassword: true, // 通过第三方注册的用户需要修改初始密码
                password: crypto.randomBytes(16).toString('hex'), // 随机生成一个密码
                role: UserRole.USER,

            })
            await userRepo.save(user)
        } else if (user.auth0Id !== payload.sub) {
            // 通过已验证邮箱匹配到已有账号
            if (user.auth0Id) {
                // 该邮箱已绑定其他 Auth0 身份，拒绝自动登录，避免账号接管
                throw createLocalizedError(event, 409, 'AUTH_EMAIL_ALREADY_BOUND', 'errors.AUTH_EMAIL_ALREADY_BOUND')
            }
            // 只有本地账号的邮箱已经验证，才允许按邮箱自动绑定
            // 否则攻击者可先注册他人邮箱（无需验证）再等待对方 Auth0 登录，形成账号预劫持
            if (!user.emailVerified) {
                throw createLocalizedError(event, 409, 'AUTH_LOCAL_EMAIL_UNVERIFIED', 'errors.AUTH_LOCAL_EMAIL_UNVERIFIED')
            }
            // 如果未绑定 auth0Id，但邮箱已验证且相同，则绑定 auth0Id
            user.auth0Id = payload.sub
            if (verifiedEmail) {
                user.emailVerified = true
            }
            await userRepo.save(user)
        } else if (verifiedEmail && user.email === verifiedEmail && (!user.emailVerified)) {
            // 如果用户未验证邮箱，且 Auth0 已验证同一邮箱，则更新邮箱验证状态
            user.emailVerified = true
            await userRepo.save(user)
        }

        if (isUserBanned(user)) {
            throw createLocalizedError(event, 403, 'AUTH_ACCOUNT_BANNED', 'errors.AUTH_ACCOUNT_BANNED')
        }
        await linkExternalAuthAccount(user.id, 'auth0', payload.sub)
        const jwtToken = await setAuthSession(event, {
            id: user.id,
            role: user.role,
        })

        return createApiResponse({
            requirePasswordChange: user.initialPassword,
            requireEmailChange: user.initialEmail,
            requireEmailVerification: !user.emailVerified,
            token: jwtToken,
        }, 200, translateServer(event, 'errors.AUTH_LOGIN_SUCCESS'))
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
