<template>
    <div>
        <CaomeiConfigProvider locale="zh-CN">
            <CaomeiTooltipProvider>
                <CaomeiToastProvider>
                    <Toast />
                    <NuxtLayout>
                        <v-app>
                            <NuxtPage />
                        </v-app>
                    </NuxtLayout>
                </CaomeiToastProvider>
            </CaomeiTooltipProvider>
        </CaomeiConfigProvider>
    </div>
</template>
