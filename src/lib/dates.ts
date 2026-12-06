import { format, formatDistanceToNowStrict, isToday, isTomorrow, isYesterday, parseISO, type Locale } from 'date-fns'
import { cs as csLocale } from 'date-fns/locale/cs'
import { lang, t } from '@/i18n'

export const dateLocale: Locale | undefined = lang === 'cs' ? csLocale : undefined

export const todayISO = () => format(new Date(), 'yyyy-MM-dd')

export function toDate(d: string | Date) {
  return typeof d === 'string' ? parseISO(d) : d
}

/** Turn an English-style display pattern into the Czech convention (5. 12. / 5. prosince, „prosinec 2026“). */
function localPattern(p: string) {
  if (lang !== 'cs' || /^[yMd-]+$/.test(p)) return p
  let s = p.replace(/,/g, '')
  s = s.replace(/\bd MMMM\b/, 'd. MMMM').replace(/\bd MMM yyyy\b/, 'd. M. yyyy').replace(/\bd MMM yy\b/, 'd. M. yy').replace(/\bd MMM\b/, 'd. M.')
  if (s !== 'd') s = s.replace(/\bd$/, 'd.')
  if (!/\bd\b/.test(s)) s = s.replace(/MMMM/, 'LLLL').replace(/\bMMM\b/, 'LLL')
  return s
}

/** Format a date for display in the interface language. */
export function fmtDate(d: string | Date | undefined, pattern = 'd MMM yyyy') {
  if (!d) return '—'
  try {
    return format(toDate(d), localPattern(pattern), { locale: dateLocale })
  } catch {
    return '—'
  }
}

export function relDay(d: string | undefined) {
  if (!d) return '—'
  const dt = toDate(d)
  if (isToday(dt)) return t('Today')
  if (isTomorrow(dt)) return t('Tomorrow')
  if (isYesterday(dt)) return t('Yesterday')
  return fmtDate(dt, 'EEE d MMM')
}

export function ago(d: string | undefined) {
  if (!d) return '—'
  try {
    return formatDistanceToNowStrict(toDate(d), { addSuffix: true, locale: dateLocale })
  } catch {
    return '—'
  }
}

export function greeting(date = new Date()) {
  const h = date.getHours()
  if (h < 5) return t('Good night')
  if (h < 12) return t('Good morning')
  if (h < 18) return t('Good afternoon')
  return t('Good evening')
}

export function daysUntil(d: string) {
  const a = new Date()
  a.setHours(0, 0, 0, 0)
  const b = toDate(d)
  b.setHours(0, 0, 0, 0)
  return Math.round((b.getTime() - a.getTime()) / 864e5)
}
