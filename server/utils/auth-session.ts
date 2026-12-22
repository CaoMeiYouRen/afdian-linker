import type { H3Event } from 'h3'
import { getAuth } from './auth-instance'
import type { UserRole } from '@/types/user'

export interface AuthSessionUser {
    id: string
    role: string
    email?: string
    username?: string
    nickname?: string
    emailVerified?: boolean
    banned?: boolean
    banReason?: string | null
    banExpires?: Date | null
}

export function toWebHeaders(event: H3Event): Headers {
    const headers = new Headers()
    const nodeHeaders = event.node?.req?.headers || {}
    for (const [key, value] of Object.entries(nodeHeaders)) {
        if (Array.isArray(value)) {
            for (const item of value) {
                headers.append(key, item)
            }
        } else if (value !== undefined) {
            headers.set(key, String(value))
        }
    }
    return headers
}

export function applyBetterAuthHeaders(event: H3Event, headers: Headers | undefined): void {
    if (!headers) {
        return
    }
    let cookies: string[] = []
    if (typeof headers.getSetCookie === 'function') {
        cookies = headers.getSetCookie()
    } else {
        const header = headers.get('set-cookie')
        if (header) {
            cookies = [header]
        }
    }
    if (cookies.length > 0) {
        const existing = event.node?.res?.getHeader?.('set-cookie')
        let previous: string[] = []
        if (Array.isArray(existing)) {
            previous = existing
        } else if (existing) {
            previous = [String(existing)]
        }
        event.node?.res?.setHeader?.('set-cookie', [...previous, ...cookies])
    }
    for (const [key, value] of headers.entries()) {
        if (key.toLowerCase() === 'set-cookie') {
            continue
        }
        event.node?.res?.setHeader?.(key, value)
    }
}

export async function getBetterAuthSession(event: H3Event) {
    const auth = getAuth()
    const { headers, response } = await auth.api.getSession({
        headers: toWebHeaders(event),
        returnHeaders: true,
    })
    applyBetterAuthHeaders(event, headers)
    return response
}

export function isUserBanned(user: { banned?: boolean | null, banExpires?: Date | string | null } | null | undefined): boolean {
    if (!user?.banned) {
        return false
    }
    if (user.banExpires && new Date(user.banExpires).getTime() <= Date.now()) {
        return false
    }
    return true
}

export function toSessionUser(user: Record<string, any>): AuthSessionUser {
    return {
        id: user.id,
        role: (user.role || 'USER') as UserRole,
        email: user.email,
        username: user.username,
        nickname: user.nickname ?? user.name,
        emailVerified: Boolean(user.emailVerified),
        banned: Boolean(user.banned),
        banReason: user.banReason ?? null,
        banExpires: user.banExpires ?? null,
    }
}
