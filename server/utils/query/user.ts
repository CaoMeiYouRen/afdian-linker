import { z } from 'zod'
import { Repository } from 'typeorm'
import { User } from '@/server/entities/user'
import { UserRole } from '@/types/user'
import type { PaginatedData } from '@/server/types/pagination'

export const userQuerySchema = z.object({
    page: z.coerce.number({ error: 'validation.pageInvalid' }).min(1, 'validation.pageInvalid').default(1),
    perPage: z.coerce.number({ error: 'validation.perPageInvalid' }).min(1, 'validation.perPageInvalid').max(100, 'validation.perPageInvalid').default(20),
    role: z.nativeEnum(UserRole, { error: 'validation.roleInvalid' }).optional(),
    email: z.string({ error: 'validation.emailInvalid' }).email('validation.emailInvalid').optional(),
    username: z.string({ error: 'validation.invalidInput' }).optional(),
    sort: z.enum(['createdAt', 'updatedAt', 'username'], { error: 'validation.sortInvalid' }).optional(),
    order: z.enum(['ASC', 'DESC'], { error: 'validation.orderInvalid' }).default('DESC'),
})

export type UserQueryParams = z.infer<typeof userQuerySchema>

export async function queryUsers(repository: Repository<User>, params: UserQueryParams): Promise<PaginatedData<User>> {
    const where: any = {}

    if (params.role) {
        where.role = params.role
    }
    if (params.email) {
        where.email = params.email
    }
    if (params.username) {
        where.username = params.username
    }

    const [users, total] = await repository.findAndCount({
        where,
        order: {
            [params.sort || 'createdAt']: params.order,
        },
        skip: (params.page - 1) * params.perPage,
        take: params.perPage,
    })

    return {
        items: users,
        pagination: {
            currentPage: params.page,
            perPage: params.perPage,
            totalPages: Math.ceil(total / params.perPage),
            totalItems: total,
        },
    }
}
