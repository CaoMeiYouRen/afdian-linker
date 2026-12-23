import crypto from 'crypto'
import nodemailer from 'nodemailer'
import dayjs from 'dayjs'
import { createError } from 'h3'
import { escapeHtml } from './html'
import { createEmailVerifyToken } from './email-token'
import { getMessage, type AppLocale } from './i18n'
import { getDataSource } from './database'
import { VerificationCode } from '@/server/entities/verification-code'

interface UserEmailInfo {
    id: string
    username?: string
    name?: string
    email: string
}

function createSmtpError(locale: AppLocale) {
    return createError({
        statusCode: 500,
        message: getMessage(locale, 'errors.SMTP_CONFIG_ERROR'),
        data: { code: 'SMTP_CONFIG_ERROR' },
    })
}

function renderVerifyEmailHtml(locale: AppLocale, username: string, verifyUrl: string) {
    const greeting = getMessage(locale, 'email.verifyGreeting', { username: `<b>${escapeHtml(username)}</b>` })
    const safeUrl = escapeHtml(verifyUrl)
    return `<p>${greeting}</p>
    <p>${getMessage(locale, 'email.verifyIntro')}</p>
    <p>${getMessage(locale, 'email.verifyAction')}</p>
    <p><a href="${safeUrl}">${safeUrl}</a></p>
    <p>${getMessage(locale, 'email.verifyFallback')}</p>
    <p>${getMessage(locale, 'email.verifyExpiry')}</p>
    <p>${getMessage(locale, 'email.verifyIgnore')}</p>`
}

function renderResetEmailHtml(locale: AppLocale, username: string, resetUrl: string) {
    const greeting = getMessage(locale, 'email.resetGreeting', { username: `<b>${escapeHtml(username)}</b>` })
    const safeUrl = escapeHtml(resetUrl)
    return `<p>${greeting}</p>
    <p>${getMessage(locale, 'email.resetIntro')}</p>
    <p><a href="${safeUrl}">${safeUrl}</a></p>
    <p>${getMessage(locale, 'email.resetExpiry')}</p>
    <p>${getMessage(locale, 'email.resetIgnore')}</p>
    <p>${getMessage(locale, 'email.resetThanks')}</p>`
}

function createMailTransporter() {
    const config = useRuntimeConfig()
    return nodemailer.createTransport({
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpSecure,
        auth: {
            user: config.smtpUser,
            pass: config.smtpPass,
        },
    } as any)
}

export async function sendVerifyEmail(user: UserEmailInfo, targetEmail = user.email, locale: AppLocale = 'zh-CN') {
    const config = useRuntimeConfig()
    const { id } = user
    const username = user.username || user.name || user.email
    const dataSource = await getDataSource()
    const codeRepo = dataSource.getRepository(VerificationCode)
    // 生成一次性 token，并绑定本次验证的目标邮箱
    const token = createEmailVerifyToken(config.jwtSecret, id, targetEmail)
    const expires = dayjs().add(1, 'hour') // 1小时有效

    // 保存验证码
    await codeRepo.save(codeRepo.create({
        code: token,
        type: 'email_verify',
        userId: id,
        used: false,
        expiresAt: expires.toDate(),
    }))

    const verifyUrl = `${config.baseUrl}/api/user/email-verify-callback?token=${encodeURIComponent(token)}`
    const transporter = createMailTransporter()

    if (!await transporter.verify()) {
        throw createSmtpError(locale)
    }

    await transporter.sendMail({
        from: config.smtpFrom,
        to: targetEmail,
        subject: getMessage(locale, 'email.verifySubject'),
        html: renderVerifyEmailHtml(locale, username, verifyUrl),
    })
}

export async function sendResetPasswordEmail(user: UserEmailInfo, locale: AppLocale = 'zh-CN') {
    const config = useRuntimeConfig()

    const dataSource = await getDataSource()
    const codeRepo = dataSource.getRepository(VerificationCode)
    // 生成一次性token
    const token = crypto.randomBytes(32).toString('hex')
    const expires = dayjs().add(30, 'minutes')// 30分钟有效

    // 保存验证码
    await codeRepo.save(codeRepo.create({
        code: token,
        type: 'reset_password',
        user,
        used: false,
        expiresAt: expires.toDate(),
    }))
    const resetUrl = `${config.baseUrl}/reset-password?token=${token}`
    const transporter = createMailTransporter()

    if (!await transporter.verify()) {
        throw createSmtpError(locale)
    }
    await transporter.sendMail({
        from: config.smtpFrom,
        to: user.email,
        subject: getMessage(locale, 'email.resetSubject'),
        html: renderResetEmailHtml(locale, user.username || user.email, resetUrl),
    })
}

export async function sendVerificationEmailLink(user: UserEmailInfo, token: string, locale: AppLocale = 'zh-CN') {
    const config = useRuntimeConfig()
    const verifyUrl = `${config.baseUrl}/api/user/email-verify-callback?token=${encodeURIComponent(token)}`
    const transporter = createMailTransporter()
    if (!await transporter.verify()) {
        throw new Error(getMessage(locale, 'errors.SMTP_CONFIG_ERROR'))
    }
    await transporter.sendMail({
        from: config.smtpFrom,
        to: user.email,
        subject: getMessage(locale, 'email.verifySubject'),
        html: renderVerifyEmailHtml(locale, user.username || user.email, verifyUrl),
    })
}

export async function sendResetPasswordEmailByToken(user: UserEmailInfo, token: string, locale: AppLocale = 'zh-CN') {
    const config = useRuntimeConfig()
    const resetUrl = `${config.baseUrl}/reset-password?token=${encodeURIComponent(token)}`
    const transporter = createMailTransporter()
    if (!await transporter.verify()) {
        throw new Error(getMessage(locale, 'errors.SMTP_CONFIG_ERROR'))
    }
    await transporter.sendMail({
        from: config.smtpFrom,
        to: user.email,
        subject: getMessage(locale, 'email.resetSubject'),
        html: renderResetEmailHtml(locale, user.username || user.email, resetUrl),
    })
}
