import { defineNuxtModule } from 'nuxt/kit'

/**
 * caomei-ui 与现有 PrimeVue 自动导入同名冲突的条目。
 *
 * PrimeVue 在迁移期间仍通过 `@primevue/nuxt-module` 自动导入 `useToast` / `useConfirm`；
 * caomei-ui 模块也注册同名自动导入，后注册者会静默覆盖前者并产生 `Duplicated imports` 警告，
 * 使未迁移页面在运行时切到不兼容的 API。因此先保留 PrimeVue 自动导入，过滤 caomei-ui 的
 * 同名条目；已迁移页面在 S2 起显式从 `caomei-ui` 导入所需 composable。
 *
 * 移除条件：S6 移除 PrimeVue 模块与依赖后，本隔离模块及其注册一起删除。
 */
export const CONFLICTING_CAOMEI_AUTO_IMPORT_NAMES = ['useToast', 'useConfirm'] as const

/** 自动导入条目的最小结构（unimport Import 的子集）。 */
export interface AutoImportEntry {
    from?: string
    name?: string
}

/**
 * 移除来自 caomei-ui 的冲突自动导入条目。
 *
 * @param imports 待过滤的自动导入数组（原地修改）。
 * @param conflictingNames 需要移除的名字集合，默认取 {@link CONFLICTING_CAOMEI_AUTO_IMPORT_NAMES}。
 * @returns 实际移除的条目数。
 */
export function filterConflictingCaomeiImports(
    imports: AutoImportEntry[],
    conflictingNames: ReadonlySet<string> = new Set<string>(CONFLICTING_CAOMEI_AUTO_IMPORT_NAMES),
): number {
    let removed = 0

    for (let index = imports.length - 1; index >= 0; index -= 1) {
        const entry = imports[index]

        if (entry?.from === 'caomei-ui' && entry.name !== undefined && conflictingNames.has(entry.name)) {
            imports.splice(index, 1)
            removed += 1
        }
    }

    return removed
}

/**
 * afdian-linker 的 caomei-ui 自动导入隔离模块。
 *
 * 必须晚于 `caomei-ui/nuxt` 的 `imports:extend` 钩子执行；本模块位于 `modules/` 目录，
 * 由 Nuxt 在 `nuxt.config.ts` 的 `modules` 之后自动加载。
 */
export default defineNuxtModule({
    meta: {
        name: 'afdian-linker-caomei-ui-coexistence',
    },
    setup(_options, nuxt) {
        let removalObserved = false

        nuxt.hook('imports:extend', (imports) => {
            if (filterConflictingCaomeiImports(imports) > 0) {
                removalObserved = true
            }
        })

        nuxt.hook('build:before', () => {
            if (!removalObserved) {
                throw new Error(
                    '[afdian-linker-caomei-ui-coexistence] 未检测到 caomei-ui 的冲突自动导入，隔离未生效。'
                    + '请确认本模块在 caomei-ui/nuxt 之后加载。',
                )
            }
        })
    },
})
