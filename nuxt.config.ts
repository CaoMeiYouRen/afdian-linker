// https://nuxt.com/docs/api/configuration/nuxt-config
import { defineNuxtConfig } from 'nuxt/config'

export default defineNuxtConfig({
    compatibilityDate: '2025-03-15',
    devtools: { enabled: true },
    css: [
        '@/assets/caomei-theme.css',
        '@/assets/base.css',
    ],
    modules: [
        'caomei-ui/nuxt',
        '@pinia/nuxt',
        '@sentry/nuxt/module',
        '@nuxt/eslint',
        '@nuxtjs/i18n',
    ],
    eslint: {
        config: {
            standalone: false,
        },
    },
    experimental: {
        componentIslands: true,
    },
    vite: {
        resolve: {
            alias: {
            },
        },
        optimizeDeps: {
            exclude: [],
        },
        css: {
            preprocessorOptions: {
                scss: {
                    silenceDeprecations: ['import', 'legacy-js-api'], // 忽略警告
                },
            },
        },
    },
    // 注意：这里的 process.env 仅在构建期求值，私密配置会被序列化进服务端构建产物。
    // 生产运行时请通过 NUXT_ 前缀覆盖（docker-compose.yml 已映射），并确保构建环境不注入生产密钥。
    runtimeConfig: {
        public: {
            // 主题模式：auto（跟随系统，默认）/ light / dark；NUXT_PUBLIC_THEME_MODE=light 可强制浅色回退
            themeMode: process.env.NUXT_PUBLIC_THEME_MODE || 'auto',
            // 站点公开 URL：canonical/hreflang/OG 与邮件链接统一来源
            siteUrl: process.env.NUXT_PUBLIC_SITE_URL || process.env.BASE_URL || 'http://localhost:3000',
            // i18n 回退开关：NUXT_PUBLIC_I18N_ENABLED=false 隐藏语言切换并回退默认语言
            i18nEnabled: process.env.NUXT_PUBLIC_I18N_ENABLED !== 'false',
        },
        afdianUserId: process.env.AFDIAN_USER_ID,
        afdianToken: process.env.AFDIAN_TOKEN,
        webhookToken: process.env.AFDIAN_WEBHOOK_TOKEN || process.env.WEBHOOK_TOKEN,
        jwtSecret: process.env.JWT_SECRET,
        apiKeys: process.env.AUTH_API_KEYS,
        smtpHost: process.env.SMTP_HOST,
        smtpPort: process.env.SMTP_PORT,
        smtpUser: process.env.SMTP_USER,
        smtpPass: process.env.SMTP_PASS,
        smtpFrom: process.env.SMTP_FROM,
        smtpSecure: process.env.SMTP_SECURE === 'true',
        baseUrl: process.env.BASE_URL || 'http://localhost:3000',
        // OAuth 2.0 配置
        oauthClientId: process.env.OAUTH_CLIENT_ID,
        oauthClientSecret: process.env.OAUTH_CLIENT_SECRET,
        oauthAuthorizationUrl: process.env.OAUTH_AUTHORIZATION_URL,
        oauthTokenUrl: process.env.OAUTH_TOKEN_URL,
        oauthUserInfoUrl: process.env.OAUTH_USER_INFO_URL,
        oauthProviderName: process.env.OAUTH_PROVIDER_NAME || 'OAuth',
        oauthProviderId: process.env.OAUTH_PROVIDER_ID || 'oauth',
        oauthScope: process.env.OAUTH_SCOPE,
    },
    devServer: {
        port: Number(process.env.PORT || 3000),
    },
    nitro: {
        // preset: process.env.NODE_ENV === 'production' ? 'vercel' : 'node-server',
        esbuild: {
            options: {
                target: 'esnext',
                tsconfigRaw: {
                    compilerOptions: {
                        experimentalDecorators: true,
                    },
                },
            },
        },
        typescript: {
            tsConfig: {
                compilerOptions: {
                    emitDecoratorMetadata: true,
                    experimentalDecorators: true,
                    strictPropertyInitialization: false,
                },
            },
        },
        vercel: {
            functions: {
                maxDuration: 60, // 最长持续 60 秒
                memory: 1024, // 最大 1 GB 内存
            },
        },
    },
    app: {
        head: {
            script: [
                {
                    // 首屏主题引导：hydration 前根据 cookie 应用根元素 class / data-scheme，避免暗色闪烁
                    innerHTML: `(function(){try{var root=document.documentElement;var forced=root.getAttribute('data-theme-forced')||'auto';var mode=forced;if(forced==='auto'){var match=document.cookie.match(/(?:^|; *)afdian_theme=([^;]*)(?:;|$)/);var raw=match?match[1]:'';var normalized=raw.trim().toLowerCase();mode=(normalized==='light'||normalized==='dark'||normalized==='auto')?normalized:'auto';}root.classList.remove('light','dark');if(mode==='auto'){root.setAttribute('data-scheme','auto');}else{root.removeAttribute('data-scheme');root.classList.add(mode);}}catch(e){}})();`,
                },
            ],
        },
    },
    i18n: {
        locales: [
            { code: 'zh-CN', language: 'zh-CN', name: '简体中文', file: 'zh-CN.json' },
            { code: 'en', language: 'en-US', name: 'English', file: 'en-US.json' },
        ],
        defaultLocale: 'zh-CN',
        strategy: 'prefix_except_default',
        langDir: 'locales',
        baseUrl: process.env.NUXT_PUBLIC_SITE_URL || process.env.BASE_URL || 'http://localhost:3000',
        detectBrowserLanguage: {
            useCookie: true,
            cookieKey: 'afdian_locale',
            redirectOn: 'root',
            fallbackLocale: 'zh-CN',
        },
        experimental: {
            localeDetector: 'localeDetector.ts',
        },
    },
    // caomei-ui 统一组件库（Vuetify/PrimeVue 已在 S6 移除）；暗色/i18n 后置。
    // 主题 token 覆盖在 assets/caomei-theme.css，避免 caomeiUI.theme 生成的虚拟 CSS 在 dev 下 404。
    // 控件密度按页面视觉基线逐页校准。
    caomeiUI: {
        prefix: 'Caomei',
        darkMode: 'class',
        injectStyles: true,
    },
    sentry: {
        sourceMapsUploadOptions: {
            org: process.env.SENTRY_ORG,
            project: process.env.SENTRY_PROJECT || 'afdian-linker',
            authToken: process.env.SENTRY_AUTH_TOKEN,
        },
        autoInjectServerSentry: 'top-level-import',
    },
    sourcemap: { client: 'hidden' },
})
