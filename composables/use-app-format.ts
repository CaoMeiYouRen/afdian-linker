import { computed } from 'vue'
import { formatAppCurrency, formatAppDate } from '@/utils/app-format'

export function useAppFormat() {
    const { t, locale } = useI18n()
    const runtimeConfig = useRuntimeConfig()
    const timeZone = computed(() => String(runtimeConfig.public?.timezone || 'Asia/Shanghai'))

    const formatDate = (date: string | Date | undefined | null) => formatAppDate(date, locale.value, timeZone.value)

    const formatCurrency = (amount: number | string, currency = 'CNY') => formatAppCurrency(amount, locale.value, currency)

    const formatChannelName = (channel: string) => {
        const key = `channel.${channel}`
        return t(key) === key ? channel : t(key)
    }

    const formatStatus = (status: string) => {
        const key = `status.${status}`
        return t(key) === key ? status : t(key)
    }

    return {
        formatDate,
        formatCurrency,
        formatChannel: formatChannelName,
        formatStatus,
    }
}
