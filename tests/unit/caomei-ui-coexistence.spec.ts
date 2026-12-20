// @vitest-environment node

import { describe, expect, it } from 'vitest'
import {
    CONFLICTING_CAOMEI_AUTO_IMPORT_NAMES,
    filterConflictingCaomeiImports,
    type AutoImportEntry,
} from '@/modules/caomei-ui-coexistence'

function createEntry(from: string, name: string): AutoImportEntry {
    return { from, name }
}

describe('filterConflictingCaomeiImports', () => {
    it('移除 caomei-ui 的 useToast 与 useConfirm，保留其他条目', () => {
        const imports = [
            createEntry('caomei-ui', 'useToast'),
            createEntry('caomei-ui', 'useConfirm'),
            createEntry('caomei-ui', 'useLocale'),
            createEntry('caomei-ui', 'useTheme'),
            createEntry('caomei-ui', 'provideLocale'),
        ]

        expect(filterConflictingCaomeiImports(imports)).toBe(2)
        expect(imports).toEqual([
            createEntry('caomei-ui', 'useLocale'),
            createEntry('caomei-ui', 'useTheme'),
            createEntry('caomei-ui', 'provideLocale'),
        ])
    })

    it('不影响其他来源的同名条目', () => {
        const imports = [
            createEntry('primevue/usetoast', 'useToast'),
            createEntry('primevue/useconfirm', 'useConfirm'),
            createEntry('caomei-ui', 'useToast'),
        ]

        expect(filterConflictingCaomeiImports(imports)).toBe(1)
        expect(imports).toEqual([
            createEntry('primevue/usetoast', 'useToast'),
            createEntry('primevue/useconfirm', 'useConfirm'),
        ])
    })

    it('支持自定义冲突集合', () => {
        const imports = [
            createEntry('caomei-ui', 'useToast'),
            createEntry('caomei-ui', 'useLocale'),
        ]

        expect(filterConflictingCaomeiImports(imports, new Set(['useLocale']))).toBe(1)
        expect(imports).toEqual([createEntry('caomei-ui', 'useToast')])
    })

    it('空数组与缺字段条目不会抛错', () => {
        expect(filterConflictingCaomeiImports([])).toBe(0)
        expect(filterConflictingCaomeiImports([{}, { from: 'caomei-ui' }])).toBe(0)
    })

    it('冲突名清单覆盖 useToast 与 useConfirm', () => {
        expect([...CONFLICTING_CAOMEI_AUTO_IMPORT_NAMES]).toEqual(['useToast', 'useConfirm'])
    })
})
