/**
 * 测试用内存 TypeORM 仓储替身：只实现认证/订单路由使用的查询能力，不连接真实数据库。
 * 注意：这是 TypeORM 的非等价子集——不支持事务回滚/快照、select:false、唯一约束、
 * gte/lte/not 等未列出的 FindOperator；返回行引用而非新实体。依赖这些语义的路径
 * 必须由真实 Postgres service 集成测试覆盖（见 T4 方案待裁定项）。
 */
type Row = Record<string, any>
type WhereClause = Record<string, any>

function matchCondition(actual: any, condition: any): boolean {
    if (condition && typeof condition === 'object') {
        if (condition.type === 'in') {
            return Array.isArray(condition.value) && condition.value.includes(actual)
        }
        if (condition.type === 'lessThan') {
            return new Date(actual).getTime() < new Date(condition.value).getTime()
        }
        if (condition.type) {
            throw new Error(`内存数据库不支持 FindOperator：${condition.type}`)
        }
    }
    return actual === condition
}

function matchesWhere(row: Row, where?: WhereClause | WhereClause[]): boolean {
    if (!where) {
        return true
    }
    if (Array.isArray(where)) {
        return where.some((clause) => matchesWhere(row, clause))
    }
    return Object.entries(where).every(([key, condition]) => matchCondition(row[key], condition))
}

function applyOrder(rows: Row[], order?: Record<string, 'ASC' | 'DESC'>) {
    if (!order) {
        return rows
    }
    const entries = Object.entries(order)
    return [...rows].sort((a, b) => {
        for (const [key, direction] of entries) {
            const left = a[key] instanceof Date ? a[key].getTime() : a[key]
            const right = b[key] instanceof Date ? b[key].getTime() : b[key]
            if (left === right) {
                continue
            }
            const result = left > right ? 1 : -1
            return direction === 'DESC' ? -result : result
        }
        return 0
    })
}

export interface MemoryDbOptions {
    users?: Row[]
    plans?: Row[]
    orders?: Row[]
    webhookLogs?: Row[]
}

export function createMemoryDb(seed: MemoryDbOptions = {}) {
    const collections: Record<string, Map<string, Row>> = {
        User: new Map((seed.users || []).map((row) => [row.id, { ...row }])),
        Plan: new Map((seed.plans || []).map((row) => [row.id, { ...row }])),
        Order: new Map((seed.orders || []).map((row) => [row.id, { ...row }])),
        WebhookLog: new Map((seed.webhookLogs || []).map((row, index) => [row.id || `log-${index + 1}`, { ...row }])),
    }
    const counters: Record<string, number> = { User: 0, Plan: 0, Order: 0, WebhookLog: 0 }
    const idPrefix: Record<string, string> = { User: 'user', Plan: 'plan', Order: 'order', WebhookLog: 'log' }
    const state = {
        users: collections.User,
        plans: collections.Plan,
        orders: collections.Order,
        webhookLogs: collections.WebhookLog,
        queries: [] as Array<{ collection: string, method: string, options?: any }>,
        saves: [] as Array<{ collection: string, value: any }>,
    }

    const resolveCollection = (entity: any) => {
        const name = typeof entity === 'string' ? entity : (entity?.name || entity?.__entityName)
        if (!name || !collections[name]) {
            throw new Error(`内存数据库未注册实体：${name}`)
        }
        return { name, map: collections[name] }
    }

    const enrich = (row: Row, name: string, relations?: string[]) => {
        if (name !== 'Order' || !relations?.length) {
            return row
        }
        const result = { ...row }
        if (relations.includes('plan') && !result.plan && result.planId) {
            const plan = collections.Plan?.get(result.planId)
            if (plan) {
                result.plan = plan
            }
        }
        if (relations.includes('user') && !result.user && result.userId) {
            const user = collections.User?.get(result.userId)
            if (user) {
                result.user = user
            }
        }
        return result
    }

    const makeRepository = (entity: any) => {
        const { name, map } = resolveCollection(entity)
        const repository: Record<string, any> = {
            find: async (options: any = {}) => {
                state.queries.push({ collection: name, method: 'find', options })
                return applyOrder([...map.values()].filter((row) => matchesWhere(row, options.where)), options.order)
                    .slice(options.skip || 0, (options.skip || 0) + (options.take || Infinity))
                    .map((row) => enrich(row, name, options.relations))
            },
            findOne: async (options: any = {}) => {
                state.queries.push({ collection: name, method: 'findOne', options })
                const row = [...map.values()].find((item) => matchesWhere(item, options.where))
                return row ? enrich(row, name, options.relations) : null
            },
            findOneBy: async (where: WhereClause) => {
                state.queries.push({ collection: name, method: 'findOneBy', options: { where } })
                return [...map.values()].find((item) => matchesWhere(item, where)) || null
            },
            findAndCount: async (options: any = {}) => {
                state.queries.push({ collection: name, method: 'findAndCount', options })
                const filtered = applyOrder([...map.values()].filter((row) => matchesWhere(row, options.where)), options.order)
                const items = filtered.slice(options.skip || 0, (options.skip || 0) + (options.take || Infinity))
                    .map((row) => enrich(row, name, options.relations))
                return [items, filtered.length]
            },
            countBy: async (where: WhereClause) => [...map.values()].filter((item) => matchesWhere(item, where)).length,
            create: (data: Row) => ({ ...data }),
            save: async (input: Row | Row[]) => {
                if (Array.isArray(input)) {
                    return Promise.all(input.map((item) => repository.save(item)))
                }
                const row = { ...input }
                delete row.__entityName
                if (!row.id) {
                    counters[name] = (counters[name] || 0) + 1
                    row.id = `${idPrefix[name] || 'row'}-${counters[name]}`
                }
                if (name === 'Order') {
                    row.createdAt = row.createdAt || new Date()
                    row.updatedAt = row.updatedAt || new Date()
                }
                map.set(row.id, row)
                state.saves.push({ collection: name, value: row })
                return row
            },
            update: async (where: string | WhereClause, data: Row) => {
                let affected = 0
                for (const [id, row] of map.entries()) {
                    const matches = typeof where === 'string' ? id === where : matchesWhere(row, where)
                    if (matches) {
                        map.set(id, { ...row, ...data })
                        affected += 1
                    }
                }
                return { affected }
            },
            remove: async (entityOrRows: Row | Row[]) => {
                const rows = Array.isArray(entityOrRows) ? entityOrRows : [entityOrRows]
                for (const row of rows) {
                    map.delete(row.id)
                }
                return entityOrRows
            },
            delete: async (where: string | WhereClause) => {
                let affected = 0
                for (const [id, row] of [...map.entries()]) {
                    if (typeof where === 'string' ? id === where : matchesWhere(row, where)) {
                        map.delete(id)
                        affected += 1
                    }
                }
                return { affected }
            },
        }
        return repository
    }

    const getRepository = (entity: any) => makeRepository(entity)

    const findCollectionName = (raw: Row) => {
        if (raw.__entityName) {
            return raw.__entityName
        }
        return Object.keys(collections).find((name) => raw.id && collections[name]?.has(raw.id)) || 'Order'
    }

    const manager = {
        getRepository,
        findOne: async (entity: any, options: any) => getRepository(entity).findOne(options),
        find: async (entity: any, options: any) => getRepository(entity).find(options),
        create: (entity: any, data: Row) => ({ ...getRepository(entity).create(data), __entityName: resolveCollection(entity).name }),
        save: async (entityOrData: any, maybeData?: Row) => {
            if (typeof entityOrData === 'function' || (entityOrData && typeof entityOrData === 'object' && entityOrData.name && collections[entityOrData.name])) {
                return getRepository(entityOrData).save(maybeData)
            }
            const name = findCollectionName(entityOrData)
            const row = { ...entityOrData }
            delete row.__entityName
            return getRepository({ name }).save(row)
        },
        update: async (entity: any, where: any, data: Row) => getRepository(entity).update(where, data),
    }

    const dataSource = {
        manager,
        getRepository,
        transaction: async (callback: (entityManager: typeof manager) => Promise<any>) => callback(manager),
        query: async () => [],
    }

    return {
        state,
        manager,
        dataSource,
        getRepository,
        userRepo: getRepository({ name: 'User' }),
        planRepo: getRepository({ name: 'Plan' }),
        orderRepo: getRepository({ name: 'Order' }),
        webhookLogRepo: getRepository({ name: 'WebhookLog' }),
    }
}
