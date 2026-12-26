import { defineEventHandler, setResponseHeaders } from 'h3'

// 基础安全响应头（低风险最小加固）：不引入 CSP，避免影响 Nuxt 内联脚本、Auth0/OAuth 回调与现有嵌入场景。
const SECURITY_HEADERS = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
} as const

export default defineEventHandler((event) => {
    setResponseHeaders(event, SECURITY_HEADERS)
})
