import { defineEventHandler, getQuery, sendRedirect } from 'h3'
import jwt from 'jsonwebtoken'
import { MoreThanOrEqual } from 'typeorm'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { VerificationCode } from '@/server/entities/verification-code'
import { verifyEmailVerifyToken } from '@/server/utils/email-token'
import { getAuth } from '@/server/utils/auth-instance'
import { getRequestLocale, translateServer } from '@/server/utils/i18n'
import { localizePath } from '@/utils/i18n-path'

export default defineEventHandler(async (event) => {
    const { token } = getQuery(event)
    if (!token) {
        return sendRedirect(event, localizePath(getRequestLocale(event), `/email-verify?status=fail&message=${encodeURIComponent(translateServer(event, 'errors.AUTH_VERIFY_LINK_INVALID'))}`), 302)
    }
    const config = useRuntimeConfig()
    try {
        // 优先走 better-auth 邮箱验证令牌
        try {
            const result = await getAuth().api.verifyEmail({
                query: { token: token as string },
            })
            if (result && (result as any).status) {
                return sendRedirect(event, localizePath(getRequestLocale(event), '/email-verify?status=success'), 302)
            }
        } catch (error: any) {
            const code = error?.body?.code || error?.code || ''
            if (code !== 'INVALID_TOKEN') {
                console.warn('better-auth 邮箱验证失败，尝试旧验证码回退:', error?.body?.message || error?.message || error)
            }
        }

        const dataSource = await getDataSource()
        const codeRepo = dataSource.getRepository(VerificationCode)
        const userRepo = dataSource.getRepository(User)

        // 兼容旧 VerificationCode 令牌
        const code = await codeRepo.findOne({
            where: {
                code: token as string,
                type: 'email_verify',
                used: false,
                expiresAt: MoreThanOrEqual(new Date()),
            },
            relations: ['user'],
        })

        if (code && code.user) {
            if (!verifyEmailVerifyToken(config.jwtSecret, token as string, code.user.id, code.user.email)) {
                return sendRedirect(event, localizePath(getRequestLocale(event), `/email-verify?status=fail&message=${encodeURIComponent(translateServer(event, 'errors.AUTH_VERIFY_LINK_EMAIL_CHANGED'))}`), 302)
            }
            await userRepo.update({ id: code.user.id }, { emailVerified: true })
            code.used = true
            await codeRepo.save(code)
            return sendRedirect(event, localizePath(getRequestLocale(event), '/email-verify?status=success'), 302)
        }

        // 兼容更早的 JWT 验证链接
        let payload: any
        try {
            payload = jwt.verify(token as string, config.jwtSecret) as { id: string, email: string }
        } catch {
            return sendRedirect(event, localizePath(getRequestLocale(event), `/email-verify?status=fail&message=${encodeURIComponent(translateServer(event, 'errors.AUTH_VERIFY_LINK_EXPIRED'))}`), 302)
        }
        const user = await userRepo.findOneBy({ id: payload.id })
        if (!user) {
            return sendRedirect(event, localizePath(getRequestLocale(event), `/email-verify?status=fail&message=${encodeURIComponent(translateServer(event, 'errors.AUTH_USER_NOT_FOUND'))}`), 302)
        }
        if (user.email !== payload.email) {
            return sendRedirect(event, localizePath(getRequestLocale(event), `/email-verify?status=fail&message=${encodeURIComponent(translateServer(event, 'errors.AUTH_EMAIL_CHANGED_REVERIFY'))}`), 302)
        }
        await userRepo.update({ id: user.id }, { emailVerified: true })
        return sendRedirect(event, localizePath(getRequestLocale(event), '/email-verify?status=success'), 302)
    } catch (e: any) {
        console.error(e)
        const msg = encodeURIComponent(e?.message || translateServer(event, 'errors.AUTH_VERIFY_LINK_EXPIRED'))
        return sendRedirect(event, localizePath(getRequestLocale(event), `/email-verify?status=fail&message=${msg}`), 302)
    }
})
