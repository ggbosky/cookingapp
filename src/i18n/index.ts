/**
 * Tiny i18n layer. Keys are the English source strings, so English needs no dictionary
 * and a missing translation falls back to readable English.
 *
 * The language is read synchronously from localStorage at startup (it is not sensitive),
 * so module-level constants can be translated too. Switching language reloads the app.
 */
import { createElement, Fragment, type ReactNode } from 'react'
import { cs as csDict } from './cs'

export type Lang = 'cs' | 'en'
export const LANGUAGES: Array<{ value: Lang; label: string }> = [
  { value: 'cs', label: 'Čeština' },
  { value: 'en', label: 'English' },
]

const STORAGE_KEY = 'cookflow.lang'

function readLang(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'cs'
  } catch {
    return 'cs'
  }
}

export const lang: Lang = readLang()
export const locale = lang === 'cs' ? 'cs-CZ' : 'en-US'
if (typeof document !== 'undefined') document.documentElement.lang = lang

export function setLang(next: Lang) {
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    /* private mode: the choice will not persist */
  }
  if (next !== lang) location.reload()
}

export type Entry = string | readonly [one: string, few: string, many: string]
const dict: Record<string, Entry> = lang === 'cs' ? csDict : {}

type Vars = Record<string, string | number | null | undefined>

function fill(s: string, vars?: Vars) {
  if (!vars) return s
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k] ?? '') : m))
}

function lookup(key: string): Entry | undefined {
  const e = dict[key]
  if (e === undefined && import.meta.env.DEV && lang !== 'en') missing.add(key)
  return e
}

/** Keys used at runtime that have no translation (dev only). */
export const missing = new Set<string>()
if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __i18nMissing: Set<string> }).__i18nMissing = missing

/** Translate a string. Placeholders: `{name}`. */
export function t(key: string, vars?: Vars): string {
  const e = lookup(key)
  const s = e === undefined ? key : typeof e === 'string' ? e : e[2]
  return fill(s, vars)
}

/**
 * Translate with a count. `other` is the dictionary key; its Czech entry may be a
 * [one, few (2–4), many] tuple. `{n}` is filled with the formatted count.
 */
export function tn(n: number, one: string, other: string, vars?: Vars): string {
  const all: Vars = { n: new Intl.NumberFormat(locale).format(n), ...vars }
  const e = lang === 'en' ? undefined : lookup(other)
  if (e === undefined) return fill(n === 1 ? one : other, all)
  if (typeof e === 'string') return fill(e, all)
  const a = Math.abs(n)
  const form = a === 1 ? e[0] : Number.isInteger(a) && a >= 2 && a <= 4 ? e[1] : e[2]
  return fill(form, all)
}

/** Like t(), but placeholders may be React nodes (links, bold text…). */
export function tr(key: string, vars: Record<string, ReactNode>): ReactNode {
  const s = t(key)
  const parts = s.split(/(\{\w+\})/g)
  return createElement(
    Fragment,
    null,
    ...parts.map((p, i) => {
      const m = /^\{(\w+)\}$/.exec(p)
      return createElement(Fragment, { key: i }, m && m[1] in vars ? vars[m[1]] : p)
    }),
  )
}
