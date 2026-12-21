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
