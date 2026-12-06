import { lang, locale, t, tn } from '@/i18n'
export function cn(...parts: unknown[]) {
  return parts.filter((p) => typeof p === 'string' && p).join(' ')
}

export function uid(prefix = '') {
  const r = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().replace(/-/g, '').slice(0, 16) : Math.random().toString(36).slice(2, 18)
  return prefix ? `${prefix}_${r}` : r
}

export const nowIso = () => new Date().toISOString()

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

export function round(n: number, digits = 0) {
  const f = 10 ** digits
  return Math.round(n * f) / f
}

export function sum(ns: number[]) {
  return ns.reduce((a, b) => a + b, 0)
}

export function avg(ns: number[]) {
  return ns.length ? sum(ns) / ns.length : 0
}

export function groupBy<T, K extends string>(items: T[], key: (tt: T) => K): Record<K, T[]> {
  const out = {} as Record<K, T[]>
  for (const it of items) {
    const k = key(it)
    ;(out[k] ||= []).push(it)
  }
  return out
}

export function uniq<T>(arr: T[]) {
  return Array.from(new Set(arr))
}

export function titleCase(s: string) {
  return s.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/** Human label for an enum value (`ready_to_film` → “Ready to film”), translated. */
export function labelize(s: string) {
  const tt = s.replace(/[-_]/g, ' ')
  return t(tt.charAt(0).toUpperCase() + tt.slice(1))
}

export function formatNumber(n: number | undefined | null, opts: Intl.NumberFormatOptions = {}) {
  if (n == null || Number.isNaN(n)) return '—'
  return new Intl.NumberFormat(locale, opts).format(n)
}

export function compact(n: number | undefined | null) {
  if (n == null || Number.isNaN(n)) return '—'
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}

export function money(n: number | undefined | null, currency = 'CZK') {
  if (n == null || Number.isNaN(n)) return '—'
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: currency === 'CZK' ? 0 : 2 }).format(n)
  } catch {
    return `${round(n, 2)} ${currency}`
  }
}

export function pct(n: number | undefined | null, digits = 1) {
  if (n == null || Number.isNaN(n)) return '—'
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(round(n * 100, digits)) + (lang === 'cs' ? ' %' : '%')
}

export function duration(sec: number | undefined | null) {
  if (sec == null || Number.isNaN(sec)) return '—'
  const s = Math.max(0, Math.round(sec))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${r.toString().padStart(2, '0')}`
}

export function minutes(min: number | undefined | null) {
  if (!min) return '0 min'
  if (min < 60) return `${Math.round(min)} min`
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return m ? `${h} h ${m} min` : `${h} h`
}

export function bytes(n: number | undefined | null) {
  if (!n) return '0 B'
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  let v = n
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024
    i++
  }
  return `${round(v, v < 10 && i > 0 ? 1 : 0)} ${u[i]}`
}

export function plural(n: number, one: string, many = one + 's') {
  return tn(n, `{n} ${one}`, `{n} ${many}`)
}

export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

export function matches(query: string, ...fields: Array<string | undefined | string[]>) {
  const q = normalize(query)
  if (!q) return true
  const hay = normalize(fields.flat().filter(Boolean).join(' '))
  return q.split(/\s+/).every((w) => hay.includes(w))
}

export function moveItem<T>(arr: T[], from: number, to: number) {
  const copy = arr.slice()
  const [it] = copy.splice(from, 1)
  copy.splice(to, 0, it)
  return copy
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function downloadText(text: string, filename: string, mime = 'text/plain') {
  downloadBlob(new Blob([text], { type: `${mime};charset=utf-8` }), filename)
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

export function safeFilename(s: string) {
  return normalize(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'file'
}

/** Deterministic pseudo-random generator so local generation is stable per input. */
export function seeded(seedText: string) {
  let h = 2166136261
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return () => {
    h += 0x6d2b79f5
    let tt = h
    tt = Math.imul(tt ^ (tt >>> 15), tt | 1)
    tt ^= tt + Math.imul(tt ^ (tt >>> 7), tt | 61)
    return ((tt ^ (tt >>> 14)) >>> 0) / 4294967296
  }
}

export function pick<T>(arr: readonly T[], rnd: () => number = Math.random): T {
  return arr[Math.floor(rnd() * arr.length)]
}

export function shuffle<T>(arr: readonly T[], rnd: () => number = Math.random): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
