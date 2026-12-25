<template>
    <div class="auth-page">
        <CaomeiCard
            class="auth-page__card"
            variant="elevated"
            padding="none"
        >
            <div class="auth-page__header">
                <span
                    v-if="$slots.icon"
                    class="auth-page__icon"
                >
                    <slot name="icon" />
                </span>
                <h1 class="auth-page__title">
                    {{ title }}
                </h1>
            </div>
            <slot />
        </CaomeiCard>
    </div>
</template>

<script setup lang="ts">
defineProps<{
    title: string
}>()
</script>

<style lang="scss" scoped>
.auth-page {
    min-height: 100vh;
    min-width: 100vw;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--app-auth-background);
    padding: 20px;
    overflow-x: hidden;
}

.auth-page__card {
    --caomei-card-radius: var(--app-auth-card-radius);
    --caomei-card-bg: var(--app-auth-card-bg);
    --caomei-card-shadow: var(--app-auth-card-shadow);

    width: 100%;
    max-width: var(--app-auth-card-max-width);
    min-width: 320px;
    box-sizing: border-box;
    backdrop-filter: blur(10px);
    overflow: hidden;
}

.auth-page__header {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: var(--app-auth-header-padding);
    color: var(--caomei-color-text);
}

.auth-page__icon {
    display: inline-flex;
    flex-shrink: 0;
    color: var(--caomei-color-primary);
}

.auth-page__title {
    margin: 0;
    font-size: var(--app-auth-title-size);
    font-weight: 700;
    line-height: 1.25;
}

@media (width <= 600px) {
    .auth-page {
        padding: 8px;
    }

    .auth-page__card {
        max-width: 100vw;
        min-width: 0;
    }
}
</style>
