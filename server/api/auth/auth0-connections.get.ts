import { ManagementClient } from 'auth0'
import { createApiResponse } from '@/server/types/api'
import { getCacheStore } from '@/server/utils/cache'

const AUTH0_CLIENT_ID = process.env.VITE_AUTH0_CLIENT_ID || ''
const AUTH0_DOMAIN = process.env.AUTH0_DOMAIN || process.env.VITE_AUTH0_DOMAIN || ''
const AUTH0_MGMT_CLIENT_ID = process.env.AUTH0_MGMT_CLIENT_ID || ''
const AUTH0_MGMT_CLIENT_SECRET = process.env.AUTH0_MGMT_CLIENT_SECRET || ''

const CACHE_KEY = 'AUTH0_ALL_CONNECTIONS'

export default defineEventHandler(async () => {
    if (process.env.NODE_ENV === 'development') { // 开发环境返回固定值
        return createApiResponse({
            connections: [
                'Google',
                'GitHub',
                'Microsoft',
            ],
        })
    }
    // 未配置 Auth0 时直接返回空列表，避免向占位域名发起无意义的外部请求
    if (!AUTH0_DOMAIN || !AUTH0_CLIENT_ID || !AUTH0_MGMT_CLIENT_ID || !AUTH0_MGMT_CLIENT_SECRET) {
        return createApiResponse({
            connections: [],
        })
    }
    const cache = getCacheStore()
    const cachedConnections = await cache.get<string[]>(CACHE_KEY)
    if (cachedConnections?.length) {
        return createApiResponse({
            connections: cachedConnections,
        })
    }

    const managementClient = new ManagementClient({
        domain: AUTH0_DOMAIN,
        clientId: AUTH0_MGMT_CLIENT_ID,
        clientSecret: AUTH0_MGMT_CLIENT_SECRET,
    })

    const allConnections = [] as any[]
    for await (const connection of await managementClient.connections.list()) {
        allConnections.push(connection)
    }
    const enabledConnections = allConnections.filter(
        (conn: any) => Array.isArray(conn?.enabled_clients) && conn.enabled_clients.includes(AUTH0_CLIENT_ID),
    )
    const filteredConnectionNames = enabledConnections
        .map((conn: any) => conn.name)
        .filter((name: string) => !['email', 'Username-Password-Authentication'].includes(name))
        .map((conn) => {
            if (conn.includes('google')) {
                return 'Google'
            }
            if (conn.includes('github')) {
                return 'GitHub'
            }
            if (conn.includes('windowslive')) {
                return 'Microsoft'
            }
            return conn
        })

    await cache.set(CACHE_KEY, filteredConnectionNames, 1000 * 60 * 60 * 24) // 缓存24小时
    return createApiResponse({
        connections: filteredConnectionNames,
    })
})
