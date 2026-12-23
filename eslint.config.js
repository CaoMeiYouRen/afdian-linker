import cmyrConfig from 'eslint-config-cmyr/nuxt'
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(cmyrConfig, {
    rules: {
        'no-undef': 'warn',
        'implicit-arrow-linebreak': 'warn',
        'vue/require-name-property': 'off',
        'vue/multi-word-component-names': 'off',
        'no-console': 'warn',
        'vue/valid-v-slot': 'off',
    },
}, {
    // 同步生成的 zh/en 消息镜像文件，随翻译增长超过通用 max-lines 阈值，单独豁免
    files: ['server/utils/i18n-messages.ts'],
    rules: {
        'max-lines': 'off',
    },
})
