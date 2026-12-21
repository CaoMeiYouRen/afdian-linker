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
    background: linear-gradient(135deg, #1976D2 0%, #764ba2 100%);
    padding: 20px;
    overflow-x: hidden;
}

.auth-page__card {
    --caomei-card-radius: 16px;
    --caomei-card-bg: rgb(255, 255, 255, 0.95);
    --caomei-card-shadow: 0 1px 2px rgb(0, 0, 0, 0.3), 0 1px 3px 1px rgb(0, 0, 0, 0.15);

    width: 100%;
    max-width: 600px;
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
    padding: 24px;
    color: var(--caomei-color-text);
}

.auth-page__icon {
    display: inline-flex;
    flex-shrink: 0;
    color: var(--caomei-color-primary);
}

.auth-page__title {
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    line-height: 1.25;
}

@media (width <= 600px) {
    .auth-page {
        padding: 8px;
    }

    .auth-page__card {
        --caomei-card-radius: 0;
        --caomei-card-shadow: none;

        max-width: 100vw;
        min-width: 0;
    }

    .auth-page__header {
        padding: 16px 12px;
    }
}
</style>
