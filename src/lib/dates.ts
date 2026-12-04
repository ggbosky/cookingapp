import { format, formatDistanceToNowStrict, isToday, isTomorrow, isYesterday, parseISO } from 'date-fns'

export const todayISO = () => format(new Date(), 'yyyy-MM-dd')

export function toDate(d: string | Date) {
  return typeof d === 'string' ? parseISO(d) : d
}

export function fmtDate(d: string | Date | undefined, pattern = 'd MMM yyyy') {
  if (!d) return '—'
  try {
    return format(toDate(d), pattern)
  } catch {
    return '—'
  }
}

export function relDay(d: string | undefined) {
  if (!d) return '—'
  const dt = toDate(d)
  if (isToday(dt)) return 'Today'
  if (isTomorrow(dt)) return 'Tomorrow'
  if (isYesterday(dt)) return 'Yesterday'
  return format(dt, 'EEE d MMM')
}

export function ago(d: string | undefined) {
  if (!d) return '—'
  try {
    return formatDistanceToNowStrict(toDate(d), { addSuffix: true })
  } catch {
    return '—'
  }
}

export function greeting(date = new Date()) {
  const h = date.getHours()
  if (h < 5) return 'Good night'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export function daysUntil(d: string) {
  const a = new Date()
  a.setHours(0, 0, 0, 0)
  const b = toDate(d)
  b.setHours(0, 0, 0, 0)
  return Math.round((b.getTime() - a.getTime()) / 864e5)
}
