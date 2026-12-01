import { z } from 'zod'
import bcrypt from 'bcrypt'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { revokeUserSessions, setAuthSession, type Session } from '@/server/utils/session'
import { assertSameOrigin } from '@/server/utils/request'
import { createApiResponse } from '@/server/types/api'

const schema = z.object({
    oldPassword: z.string().min(1).max(255),
    newPassword: z.string().min(6).max(255), // .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d]{8,}$/),
})

export default defineEventHandler(async (event) => {
    try {
        assertSameOrigin(event)
        const body = schema.parse(await readBody(event))
        const auth = event.context.auth as Session
        const userId = auth.id

        const dataSource = await getDataSource()
        const userRepo = dataSource.getRepository(User)

        const user = await userRepo.createQueryBuilder('user')
            .where({ id: userId })
            .addSelect('user.password')
            .getOne()

        if (!user || !await bcrypt.compare(body.oldPassword, user.password)) {
            throw createError({
                statusCode: 401,
                message: '当前密码不正确',
            })
        }

        await userRepo.update(userId, {
            password: await bcrypt.hash(body.newPassword, 10),
            initialPassword: false,
        })
        // 改密后吊销该用户此前签发的所有会话，并为当前设备重新签发会话
        await revokeUserSessions(userId)
        setAuthSession(event, { id: userId, role: auth.role })

        return createApiResponse({ success: true }, 200, '密码修改成功')
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createError({
                statusCode: 400,
                message: error.issues.map((e) => e.message).join(', '),
                data: error.issues,
            })
        }
        throw error
    }
})

