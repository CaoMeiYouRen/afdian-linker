import crypto from 'crypto'

const TOKEN_SEPARATOR = '.'
const TOKEN_RANDOM_BYTES = 32

function signEmailVerifyToken(secret: string, userId: string, email: string, random: string) {
    return crypto
        .createHmac('sha256', secret)
        .update(`email_verify:${userId}:${email}:${random}`)
        .digest('hex')
}

/**
 * @description 生成绑定用户与目标邮箱的邮箱验证 token
 *
 * token 格式为 `<random>.<signature>`，签名覆盖 userId 与 email。
 * 回调时用用户当前邮箱重新计算签名，即可判断邮箱在签发后是否被修改。
 *
 * @export
 * @param {string} secret 签名密钥
 * @param {string} userId 用户 ID
 * @param {string} email 本次验证的目标邮箱
 * @return {*}  {string}
 */
export function createEmailVerifyToken(secret: string, userId: string, email: string) {
    const random = crypto.randomBytes(TOKEN_RANDOM_BYTES).toString('hex')
    return `${random}${TOKEN_SEPARATOR}${signEmailVerifyToken(secret, userId, email, random)}`
}

/**
 * @description 校验邮箱验证 token 是否由指定密钥签发，且仍绑定到当前的 userId 与 email
 *
 * @export
 * @param {string} secret 签名密钥
 * @param {string} token 待校验的 token
 * @param {string} userId 用户 ID
 * @param {string} email 用户当前邮箱
 * @return {*}  {boolean}
 */
export function verifyEmailVerifyToken(secret: string, token: string, userId: string, email: string) {
    const index = token.indexOf(TOKEN_SEPARATOR)
    if (index <= 0 || index === token.length - 1) {
        return false
    }
    const random = token.slice(0, index)
    const signature = token.slice(index + 1)
    const expected = signEmailVerifyToken(secret, userId, email, random)
    if (signature.length !== expected.length) {
        return false
    }
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
}
