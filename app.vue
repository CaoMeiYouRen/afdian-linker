<template>
    <div>
        <CaomeiConfigProvider locale="zh-CN">
            <CaomeiTooltipProvider>
                <CaomeiToastProvider>
                    <NuxtLayout>
                        <NuxtPage />
                    </NuxtLayout>
                </CaomeiToastProvider>
            </CaomeiTooltipProvider>
        </CaomeiConfigProvider>
    </div>
</template>

<script setup lang="ts">
import { useAppTheme } from '@/composables/use-app-theme'

useAppTheme()
</script>
