import { computed } from 'vue'

export function useAppFormat() {
    const { t, locale } = useI18n()
    const runtimeConfig = useRuntimeConfig()
    const intlLocale = computed(() => locale.value === 'en' ? 'en-US' : 'zh-CN')
    const timeZone = computed(() => String(runtimeConfig.public?.timezone || 'Asia/Shanghai'))

    const formatDate = (date: string | Date | undefined | null) => {
        if (!date) {
            return ''
        }
        const value = new Date(date)
        if (Number.isNaN(value.getTime())) {
            return ''
        }
        const formatter = new Intl.DateTimeFormat(intlLocale.value, {
            timeZone: timeZone.value,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
        })
        const formatted = formatter.format(value)
        return locale.value === 'en' ? formatted : formatted.replace(/\//g, '-')
    }

    const formatCurrency = (amount: number | string, currency = 'CNY') => new Intl.NumberFormat(intlLocale.value, {
        style: 'currency',
        currency: currency || 'CNY',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(amount))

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
