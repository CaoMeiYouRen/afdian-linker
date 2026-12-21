<template>
    <div class="about-page">
        <CaomeiCard
            class="about-card"
            variant="elevated"
        >
            <h1 class="about-title">
                关于 afdian-linker
            </h1>
            <p class="about-text">
                <b>afdian-linker</b> 是一个基于 Nuxt 3 &amp; TypeScript 的全栈项目，集成了爱发电 API，提供统一的订单管理、赞助支付和外部查询能力。
            </p>
            <ul class="about-list">
                <li>支持多支付渠道扩展（如爱发电等）</li>
                <li>统一订单生命周期管理</li>
                <li>安全的 API 查询接口</li>
                <li>丰富的后台管理功能（订单、用户、商品、Webhook 日志等）</li>
                <li>邮箱验证、第三方登录（Auth0）、初始密码/邮箱安全提醒</li>
                <li>支持多种推送渠道（Server酱、钉钉、企业微信、邮件等）</li>
            </ul>
            <p class="about-text">
                项目地址：
                <a
                    href="https://github.com/CaoMeiYouRen/afdian-linker"
                    target="_blank"
                    rel="noopener"
                >GitHub 仓库</a>
            </p>
            <p class="about-text">
                作者：
                <a
                    href="https://github.com/CaoMeiYouRen"
                    target="_blank"
                    rel="noopener"
                >CaoMeiYouRen</a>
            </p>
            <p class="about-text">
                欢迎提出建议或贡献代码！详细贡献指南请见
                <a
                    href="https://github.com/CaoMeiYouRen/afdian-linker/blob/master/CONTRIBUTING.md"
                    target="_blank"
                    rel="noopener"
                >CONTRIBUTING.md</a>
            </p>
        </CaomeiCard>
    </div>
</template>

<style lang="scss" scoped>
.about-page {
    width: 100%;
    display: flex;
    justify-content: center;
    padding: 24px;
    box-sizing: border-box;
}

.about-card {
    max-width: 530px;
    width: 100%;
    min-height: 500px;
    margin-top: 20px;
    text-align: center;
}

.about-title {
    margin: 0 0 16px;
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1.4;
}

.about-text {
    margin: 0 0 16px;
    font-size: 1rem;
    line-height: 1.7;
}

.about-text a {
    color: var(--caomei-color-primary-text);
}

.about-list {
    display: inline-block;
    margin: 0 auto 1.5rem;
    padding-left: 1.2em;
    text-align: left;
    line-height: 1.8;
}

@media (width <= 600px) {
    .about-card {
        max-width: 98vw;
        min-height: 0;
        margin-top: 2px;
    }
}
</style>
