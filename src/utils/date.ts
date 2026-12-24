export const APP_TIMEZONE = 'Asia/Kathmandu'
export function formatDate(date: Date) { return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: APP_TIMEZONE }).format(date) }
