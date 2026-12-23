import { defineEventHandler, readBody } from 'h3'
import { z } from 'zod'
import { getDataSource } from '@/server/utils/database'
import { User } from '@/server/entities/user'
import { createApiResponse } from '@/server/types/api'
import { assertSameOrigin } from '@/server/utils/request'
import { createLocalizedValidationError, translateServer } from '@/server/utils/i18n'

const schema = z.object({
    nickname: z.string({ error: 'validation.nicknameRequired' }).min(1, 'validation.nicknameRequired').max(255, 'validation.nicknameTooLong'),
})

export default defineEventHandler(async (event) => {
    assertSameOrigin(event)
    const auth = event.context.auth as Session
    if (!auth) {
        return createApiResponse({ code: 'AUTH_NEED_LOGIN' }, 401, translateServer(event, 'errors.AUTH_NEED_LOGIN'))
    }
    try {
        const body = schema.parse(await readBody(event))
        const nickname = body?.nickname?.trim()
        if (!nickname) {
            return createApiResponse({ code: 'VALIDATION_ERROR' }, 400, translateServer(event, 'validation.nicknameRequired'))
        }
        const dataSource = await getDataSource()
        const repo = dataSource.getRepository(User)
        await repo.update({ id: auth.id }, { nickname })
        return createApiResponse(null, 200, 'ok')
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw createLocalizedValidationError(event, error.issues)
        }
        throw error
    }
})
