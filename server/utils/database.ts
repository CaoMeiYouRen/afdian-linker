import { randomBytes } from 'crypto'
import { DataSource } from 'typeorm'
import { SnakeCaseNamingStrategy } from './naming-strategy'
import { VerificationCode } from '@/server/entities/verification-code'
import { Order } from '@/server/entities/order'
import { User, UserRole } from '@/server/entities/user'
import { WebhookLog } from '@/server/entities/webhook-log'
import { Plan } from '@/server/entities/plan'
import { AuthAccount } from '@/server/entities/auth-account'
import { AuthSession } from '@/server/entities/auth-session'
import { AuthVerification } from '@/server/entities/auth-verification'
import { AuditLog } from '@/server/entities/audit-log'

let AppDataSource: DataSource = null as any

// 连接状态
let isInitialized = false

export const initializeDB = async () => {
    if (!isInitialized) {
        try {
            AppDataSource = new DataSource({
                type: 'postgres',
                url: process.env.DATABASE_URL,
                entities: [Order, User, WebhookLog, Plan, VerificationCode, AuthAccount, AuthSession, AuthVerification, AuditLog],
                synchronize: process.env.NODE_ENV !== 'production',
                logging: process.env.NODE_ENV === 'development',
                ssl: false,
                extra: {
                    max: 20,
                    connectionTimeoutMillis: 60000,
                },
                cache: false,
                // 所有表（或集合）加的前缀
                entityPrefix: process.env.ENTITY_PREFIX || 'afdian_',
                // 表、字段命名策略，改为 snake_case
                namingStrategy: new SnakeCaseNamingStrategy(),
            })
            await AppDataSource.initialize()
            isInitialized = true
            console.info('数据库连接已初始化')
            await initAdmin()
        } catch (error) {
            console.error('数据库初始化失败:', error)
            throw error
        }
    }
    return AppDataSource
}

export const initAdmin = async () => {
    if (!isInitialized) {
        await initializeDB()
    }
    const userRepository = AppDataSource.getRepository(User)
    const adminUser = await userRepository.findOneBy({ username: 'admin' })
    if (!adminUser) {
        const configuredPassword = process.env.ADMIN_PASSWORD?.trim()
        // 把示例占位值视为未配置，避免直接复制 .env.example 后得到弱口令
        const placeholderPasswords = new Set(['xxx', '123456', 'password', 'changeme'])
        const usablePassword = configuredPassword && !placeholderPasswords.has(configuredPassword.toLowerCase())
            ? configuredPassword
            : ''
        // 不再使用固定默认口令；未配置或使用占位值时生成随机初始密码并仅在启动日志输出一次
        const generatedPassword = !usablePassword
        const initialPasswordValue = usablePassword || randomBytes(18).toString('base64url')
        const requiresPasswordChange = generatedPassword || initialPasswordValue.length < 12
        const newAdminUser = userRepository.create({
            username: 'admin',
            nickname: '管理员',
            password: initialPasswordValue,
            email: process.env.ADMIN_EMAIL || 'admin@example.com', // 初始邮箱
            initialPassword: requiresPasswordChange, // 是否需要修改初始密码
            initialEmail: !process.env.ADMIN_EMAIL, // 是否需要修改初始邮箱
            emailVerified: true, // 管理员邮箱由部署者通过 ADMIN_EMAIL 提供，视为已验证，避免新部署无法登录
            role: UserRole.ADMIN,
            image: null,
            banned: false,
        })
        // 密码在读取时不可选，需要显式获取哈希后写入 better-auth credential account
        await userRepository.save(newAdminUser)
        const savedAdmin = await userRepository.createQueryBuilder('user').where({ id: newAdminUser.id }).addSelect('user.password').getOne()
        if (savedAdmin?.password) {
            const accountRepo = AppDataSource.getRepository(AuthAccount)
            const existAccount = await accountRepo.findOneBy({ providerId: 'credential', accountId: savedAdmin.id })
            if (!existAccount) {
                await accountRepo.save(accountRepo.create({
                    userId: savedAdmin.id,
                    providerId: 'credential',
                    accountId: savedAdmin.id,
                    password: savedAdmin.password,
                }))
            }
        }
        console.info('管理员用户已创建:', newAdminUser.id)
        if (generatedPassword) {
            console.warn('未配置有效的 ADMIN_PASSWORD，已生成随机初始密码。请立即保存并在首次登录后修改：')
            console.warn(`管理员初始密码: ${initialPasswordValue}`)
        } else if (requiresPasswordChange) {
            console.warn('ADMIN_PASSWORD 长度不足 12 位，已标记为需要首次登录后修改。')
        }
        return newAdminUser
    }
    if (adminUser.initialPassword) {
        console.warn('管理员账号仍标记为使用初始密码。若尚未修改，请立即登录修改，或重置数据库中的管理员密码。')
    }
    console.info('管理员用户已存在:', adminUser.id)
    return adminUser
}

export const getDataSource = async () => {
    if (!isInitialized) {
        await initializeDB()
    }
    return AppDataSource
}

export const checkDBHealth = async () => {
    try {
        const dataSource = await getDataSource()
        await dataSource.query('SELECT 1')
        return true
    } catch (error) {
        console.error('数据库健康检查失败:', error)
        return false
    }
}

export default AppDataSource
