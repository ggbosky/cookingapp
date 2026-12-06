/** Unit normalisation, conversion and quantity formatting. */
import { round } from './utils'
import { lang } from '@/i18n'

type Dim = 'mass' | 'volume' | 'count' | 'other'
interface UnitDef { canonical: string; dim: Dim; factor: number }

// factor converts to base unit (g for mass, ml for volume, pc for count)
const UNITS: Record<string, UnitDef> = {}
function def(names: string[], canonical: string, dim: Dim, factor: number) {
  for (const n of names) UNITS[n] = { canonical, dim, factor }
}
def(['g', 'gram', 'grams', 'gr', 'gramů', 'gramy'], 'g', 'mass', 1)
def(['kg', 'kilogram', 'kilograms', 'kilo'], 'kg', 'mass', 1000)
def(['mg'], 'mg', 'mass', 0.001)
def(['oz', 'ounce', 'ounces'], 'oz', 'mass', 28.35)
def(['lb', 'lbs', 'pound', 'pounds'], 'lb', 'mass', 453.6)
def(['ml', 'milliliter', 'milliliters', 'millilitre'], 'ml', 'volume', 1)
def(['dl', 'deciliter'], 'dl', 'volume', 100)
def(['cl'], 'cl', 'volume', 10)
def(['l', 'liter', 'liters', 'litre', 'litres', 'litr'], 'l', 'volume', 1000)
def(['tsp', 'teaspoon', 'teaspoons', 'lžička', 'lžičky', 'lžiček', 'kl'], 'tsp', 'volume', 5)
def(['tbsp', 'tablespoon', 'tablespoons', 'lžíce', 'lžic', 'pl'], 'tbsp', 'volume', 15)
def(['cup', 'cups', 'hrnek', 'hrnky'], 'cup', 'volume', 240)
def(['fl oz'], 'fl oz', 'volume', 29.57)
def(['pc', 'pcs', 'piece', 'pieces', 'ks', 'kus', 'kusy', 'x', ''], 'pc', 'count', 1)
def(['clove', 'cloves', 'stroužek', 'stroužky'], 'clove', 'count', 1)
def(['pinch', 'špetka'], 'pinch', 'other', 1)
def(['bunch', 'svazek'], 'bunch', 'count', 1)
def(['can', 'cans', 'plechovka'], 'can', 'count', 1)
def(['pack', 'package', 'balení'], 'pack', 'count', 1)
def(['slice', 'slices', 'plátek'], 'slice', 'count', 1)
def(['sheet', 'sheets'], 'sheet', 'count', 1)
def(['sprig', 'sprigs', 'snítka'], 'sprig', 'count', 1)

export const COMMON_UNITS = ['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'pc', 'clove', 'pinch', 'can', 'pack', 'slice', 'bunch']

export function unitInfo(unit: string): UnitDef {
  const u = unit.trim().toLowerCase().replace(/\.$/, '')
  return UNITS[u] ?? { canonical: unit.trim(), dim: 'other', factor: 1 }
}

export function canonicalUnit(unit: string) {
  return unitInfo(unit).canonical
}

/** Converts to the base unit of the dimension, e.g. 0.5 kg -> {q: 500, unit: 'g'} */
export function toBase(q: number, unit: string): { q: number; unit: string; dim: Dim } {
  const u = unitInfo(unit)
  if (u.dim === 'mass') return { q: q * u.factor, unit: 'g', dim: 'mass' }
  if (u.dim === 'volume') return { q: q * u.factor, unit: 'ml', dim: 'volume' }
  return { q, unit: u.canonical, dim: u.dim }
}

/** Picks a readable unit for a base quantity. */
export function humanize(q: number, unit: string): { q: number; unit: string } {
  if (unit === 'g' && q >= 1000) return { q: round(q / 1000, 2), unit: 'kg' }
  if (unit === 'ml' && q >= 1000) return { q: round(q / 1000, 2), unit: 'l' }
  return { q: round(q, q < 10 ? 1 : 0), unit }
}

export function convertForDisplay(q: number, unit: string, system: 'metric' | 'us') {
  if (system === 'metric') return { q, unit }
  const u = unitInfo(unit)
  if (u.dim === 'mass' && ['g', 'kg'].includes(u.canonical)) {
    const g = q * u.factor
    return g >= 453.6 ? { q: round(g / 453.6, 2), unit: 'lb' } : { q: round(g / 28.35, 1), unit: 'oz' }
  }
  if (u.dim === 'volume' && ['ml', 'l', 'dl'].includes(u.canonical)) {
    const ml = q * u.factor
    return ml >= 60 ? { q: round(ml / 240, 2), unit: 'cup' } : { q: round(ml / 15, 1), unit: 'tbsp' }
  }
  return { q, unit }
}

const FRACTIONS: Array<[number, string]> = [
  [0.25, '¼'], [0.333, '⅓'], [0.5, '½'], [0.667, '⅔'], [0.75, '¾'],
]

export function formatQty(q: number | null | undefined, unit?: string) {
  if (q == null) return ''
  const u = unit ? unitInfo(unit) : undefined
  const useFraction = u && (u.dim === 'count' || ['tsp', 'tbsp', 'cup'].includes(u.canonical))
  if (useFraction) {
    const whole = Math.floor(q)
    const frac = q - whole
    if (frac < 0.05) return String(whole)
    for (const [v, s] of FRACTIONS) if (Math.abs(frac - v) < 0.05) return whole ? `${whole}${s}` : s
  }
  if (q >= 100) return String(Math.round(q))
  if (q >= 10) return String(round(q, 0))
  return String(round(q, 2))
}

const UNIT_CS: Record<string, [string, string, string]> = {
  tsp: ['lžička', 'lžičky', 'lžiček'],
  tbsp: ['lžíce', 'lžíce', 'lžic'],
  cup: ['hrnek', 'hrnky', 'hrnků'],
  clove: ['stroužek', 'stroužky', 'stroužků'],
  pinch: ['špetka', 'špetky', 'špetek'],
  bunch: ['svazek', 'svazky', 'svazků'],
  can: ['plechovka', 'plechovky', 'plechovek'],
  pack: ['balení', 'balení', 'balení'],
}

/** Display name of a unit in the interface language (Czech forms depend on the amount). */
export function unitName(unit: string, q: number | null = 1) {
  if (lang !== 'cs') return unit
  const forms = UNIT_CS[unitInfo(unit).canonical] ?? UNIT_CS[unit]
  if (!forms) return unit
  const a = Math.abs(q ?? 1)
  return a === 1 ? forms[0] : !Number.isInteger(a) || (a >= 2 && a <= 4) ? forms[1] : forms[2]
}

export function formatIngredientAmount(q: number | null | undefined, unit: string, system: 'metric' | 'us' = 'metric') {
  if (q == null) return unit && unit !== 'pc' ? unitName(unit) : ''
  const c = convertForDisplay(q, unit, system)
  const unitLabel = c.unit === 'pc' ? '' : unitName(c.unit, c.q)
  return `${formatQty(c.q, c.unit)}${unitLabel ? ' ' + unitLabel : ''}`
}

/** Parses "1 1/2", "½", "1,5", "2-3" → number */
export function parseQuantity(s: string): number | null {
  const tt = s.trim().replace(',', '.')
  if (!tt) return null
  const uni: Record<string, number> = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }
  let m = tt.match(/^(\d+)?\s*([¼½¾⅓⅔⅛])$/)
  if (m) return (m[1] ? Number(m[1]) : 0) + uni[m[2]]
  m = tt.match(/^(\d+)\s+(\d+)\/(\d+)$/)
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3])
  m = tt.match(/^(\d+)\/(\d+)$/)
  if (m) return Number(m[1]) / Number(m[2])
  m = tt.match(/^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)$/)
  if (m) return (Number(m[1]) + Number(m[2])) / 2
  const n = Number(tt)
  return Number.isFinite(n) ? n : null
}
