import { betterAuth } from 'better-auth'
import { username } from 'better-auth/plugins'
import * as bcrypt from 'bcrypt'
import { Pool } from 'pg'
import { getAuthSecret, isEmailVerificationRequired } from './security'
import { sendResetPasswordEmailByToken, sendVerificationEmailLink } from './email'
import { getWebRequestLocale } from './i18n'

type BetterAuthInstance = ReturnType<typeof createAuth>

let authInstance: BetterAuthInstance | null = null
let poolInstance: Pool | null = null

function createAuth() {
    const baseURL = (process.env.NUXT_BASE_URL || process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '')
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 10,
        connectionTimeoutMillis: 15000,
    })
    poolInstance = pool
    return betterAuth({
        database: pool,
        secret: getAuthSecret(),
        baseURL,
        basePath: '/api/auth',
        trustedOrigins: [
            baseURL,
            ...(process.env.AUTH_TRUSTED_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean),
        ],
        emailAndPassword: {
            enabled: true,
            autoSignIn: false,
            minPasswordLength: 8,
            maxPasswordLength: 255,
            requireEmailVerification: isEmailVerificationRequired(),
            revokeSessionsOnPasswordReset: true,
            password: {
                hash: async (password: string) => bcrypt.hash(password, 10),
                verify: async ({ hash, password }: { hash: string, password: string }) => bcrypt.compare(password, hash),
            },
            sendResetPassword: async ({ user, token }, request) => {
                // 不阻塞请求，避免通过响应时间判断邮箱是否存在
                const locale = getWebRequestLocale(request)
                void sendResetPasswordEmailByToken(user, token, locale).catch((error) => {
                    console.error('发送重置密码邮件失败:', error)
                })
            },
        },
        emailVerification: {
            sendOnSignUp: true,
            sendOnSignIn: true,
            sendVerificationEmail: async ({ user, token }, request) => {
                const locale = getWebRequestLocale(request)
                void sendVerificationEmailLink(user, token, locale).catch((error) => {
                    console.error('发送邮箱验证邮件失败:', error)
                })
            },
        },
        session: {
            modelName: 'afdian_session',
            fields: {
                userId: 'user_id',
                expiresAt: 'expires_at',
                ipAddress: 'ip_address',
                userAgent: 'user_agent',
                createdAt: 'created_at',
                updatedAt: 'updated_at',
            },
            expiresIn: 60 * 60 * 24,
            updateAge: 60 * 60,
        },
        user: {
            modelName: 'afdian_user',
            fields: {
                name: 'nickname',
                emailVerified: 'email_verified',
                image: 'image',
                createdAt: 'created_at',
                updatedAt: 'updated_at',
            },
            additionalFields: {
                role: {
                    type: 'string',
                    required: false,
                    defaultValue: 'USER',
                    input: false,
                    fieldName: 'role',
                },
                initialPassword: {
                    type: 'boolean',
                    required: false,
                    defaultValue: false,
                    input: false,
                    fieldName: 'initial_password',
                },
                initialEmail: {
                    type: 'boolean',
                    required: false,
                    defaultValue: false,
                    input: false,
                    fieldName: 'initial_email',
                },
                banned: {
                    type: 'boolean',
                    required: false,
                    defaultValue: false,
                    input: false,
                    fieldName: 'banned',
                },
                banReason: {
                    type: 'string',
                    required: false,
                    input: false,
                    fieldName: 'ban_reason',
                },
                banExpires: {
                    type: 'date',
                    required: false,
                    input: false,
                    fieldName: 'ban_expires',
                },
                auth0Id: {
                    type: 'string',
                    required: false,
                    input: false,
                    fieldName: 'auth_0_id',
                },
                oauthId: {
                    type: 'string',
                    required: false,
                    input: false,
                    fieldName: 'oauth_id',
                },
            },
        },
        account: {
            modelName: 'afdian_account',
            fields: {
                userId: 'user_id',
                providerId: 'provider_id',
                accountId: 'account_id',
                accessToken: 'access_token',
                refreshToken: 'refresh_token',
                idToken: 'id_token',
                accessTokenExpiresAt: 'access_token_expires_at',
                refreshTokenExpiresAt: 'refresh_token_expires_at',
                createdAt: 'created_at',
                updatedAt: 'updated_at',
            },
        },
        verification: {
            modelName: 'afdian_verification',
            fields: {
                expiresAt: 'expires_at',
                createdAt: 'created_at',
                updatedAt: 'updated_at',
            },
        },
        advanced: {
            database: {
                generateId: 'uuid',
            },
            defaultCookieAttributes: {
                sameSite: 'strict',
                httpOnly: true,
            },
        },
        plugins: [
            username({
                displayUsername: false,
                usernameNormalization: false,
                minUsernameLength: 1,
                maxUsernameLength: 255,
                usernameValidator: (value: string) => typeof value === 'string' && value.length > 0 && value.length <= 255,
            }),
        ],
    })
}

export function getAuth(): BetterAuthInstance {
    if (!authInstance) {
        authInstance = createAuth()
    }
    return authInstance
}

export async function closeAuth(): Promise<void> {
    if (poolInstance) {
        await poolInstance.end()
    }
    poolInstance = null
    authInstance = null
}

export type { BetterAuthInstance }
