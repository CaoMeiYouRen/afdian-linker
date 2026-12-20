<template>
    <div>
        <CaomeiConfigProvider locale="zh-CN">
            <CaomeiToastProvider>
                <Toast />
                <NuxtLayout>
                    <v-app>
                        <NuxtPage />
                    </v-app>
                </NuxtLayout>
            </CaomeiToastProvider>
        </CaomeiConfigProvider>
    </div>
</template>
