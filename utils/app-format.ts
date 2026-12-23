export function resolveAppIntlLocale(locale?: string) {
    return locale === 'en' ? 'en-US' : 'zh-CN'
}

export function formatAppDate(date: string | Date | undefined | null, locale: string, timeZone = 'Asia/Shanghai') {
    if (!date) {
        return ''
    }
    const value = new Date(date)
    if (Number.isNaN(value.getTime())) {
        return ''
    }
    const formatter = new Intl.DateTimeFormat(resolveAppIntlLocale(locale), {
        timeZone: timeZone || 'Asia/Shanghai',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    })
    const formatted = formatter.format(value)
    return locale === 'en' ? formatted : formatted.replace(/\//g, '-')
}

export function formatAppCurrency(amount: number | string, locale: string, currency = 'CNY') {
    return new Intl.NumberFormat(resolveAppIntlLocale(locale), {
        style: 'currency',
        currency: currency || 'CNY',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(amount))
}

export function getDiscountPercent(discount: string | number): number {
    return Math.round((10 - Number(discount)) * 10)
}
