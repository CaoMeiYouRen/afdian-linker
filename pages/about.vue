<template>
    <div class="about-page">
        <CaomeiCard
            class="about-card"
            variant="elevated"
        >
            <h1 class="about-title">
                {{ t('about.title') }}
            </h1>
            <p class="about-text">
                <b>afdian-linker</b> {{ t('about.intro') }}
            </p>
            <ul class="about-list">
                <li>{{ t('about.feature1') }}</li>
                <li>{{ t('about.feature2') }}</li>
                <li>{{ t('about.feature3') }}</li>
                <li>{{ t('about.feature4') }}</li>
                <li>{{ t('about.feature5') }}</li>
                <li>{{ t('about.feature6') }}</li>
            </ul>
            <p class="about-text">
                {{ t('about.projectUrl') }}
                <a
                    href="https://github.com/CaoMeiYouRen/afdian-linker"
                    target="_blank"
                    rel="noopener"
                >{{ t('about.githubRepo') }}</a>
            </p>
            <p class="about-text">
                {{ t('about.author') }}
                <a
                    href="https://github.com/CaoMeiYouRen"
                    target="_blank"
                    rel="noopener"
                >CaoMeiYouRen</a>
            </p>
            <p class="about-text">
                {{ t('about.contribute') }}
                <a
                    href="https://github.com/CaoMeiYouRen/afdian-linker/blob/master/CONTRIBUTING.md"
                    target="_blank"
                    rel="noopener"
                >CONTRIBUTING.md</a>
            </p>
        </CaomeiCard>
    </div>
</template>

<script setup lang="ts">
const { t } = useI18n()
usePageSeo('about')
</script>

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
