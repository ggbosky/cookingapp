import type { Ingredient, PriceEntry, Recipe } from '@/data/schema'
import { toBase, unitInfo } from './units'
import { normalize, round, sum } from './utils'
import { t } from '@/i18n'

export function totalMinutes(r: Pick<Recipe, 'prepMin' | 'cookMin' | 'restMin'>) {
  return (r.prepMin || 0) + (r.cookMin || 0) + (r.restMin || 0)
}

export function scaleIngredient(ing: Ingredient, factor: number): Ingredient {
  if (ing.quantity == null) return ing
  const u = unitInfo(ing.unit)
  let q = ing.quantity * factor
  // keep countable things sensible
  if (u.dim === 'count') q = q < 1 ? round(q * 4) / 4 || 0.25 : round(q * 2) / 2
  return { ...ing, quantity: q, cost: ing.cost != null ? ing.cost * factor : undefined }
}

export function scaleRecipe(r: Recipe, servings: number): Recipe {
  const f = servings / (r.servings || 1)
  return { ...r, servings, ingredients: r.ingredients.map((i) => scaleIngredient(i, f)) }
}

/** Finds a price-book entry for an ingredient name (fuzzy, by containment). */
export function findPrice(name: string, prices: PriceEntry[]): PriceEntry | undefined {
  const n = normalize(name)
  let best: PriceEntry | undefined
  for (const p of prices) {
    const pn = normalize(p.name)
    if (n === pn) return p
    if (n.includes(pn) && (!best || pn.length > normalize(best.name).length)) best = p
  }
  return best
}

/** Estimated cost from the price book; undefined if the unit cannot be matched. */
export function estimateFromPriceBook(ing: Pick<Ingredient, 'name' | 'quantity' | 'unit'>, prices: PriceEntry[]): number | undefined {
  if (ing.quantity == null) return undefined
  const p = findPrice(ing.name, prices)
  if (!p) return undefined
  const b = toBase(ing.quantity, ing.unit)
  if (p.unit === 'kg' && b.dim === 'mass') return round((b.q / 1000) * p.price, 2)
  if (p.unit === 'l' && b.dim === 'volume') return round((b.q / 1000) * p.price, 2)
  if (p.unit === 'pc' && b.dim === 'count') return round(b.q * p.price, 2)
  // rough density fallback (water-like) between mass and volume
  if (p.unit === 'kg' && b.dim === 'volume') return round((b.q / 1000) * p.price, 2)
  if (p.unit === 'l' && b.dim === 'mass') return round((b.q / 1000) * p.price, 2)
  return undefined
}

export interface CostLine { ingredient: Ingredient; cost?: number; source: 'manual' | 'price-book' | 'missing' }

export function costBreakdown(r: Recipe, prices: PriceEntry[]) {
  const lines: CostLine[] = r.ingredients.map((ing) => {
    if (ing.cost != null) return { ingredient: ing, cost: ing.cost, source: 'manual' }
    const est = estimateFromPriceBook(ing, prices)
    return est != null ? { ingredient: ing, cost: est, source: 'price-book' } : { ingredient: ing, source: 'missing' }
  })
  const ingredientsTotal = sum(lines.map((l) => l.cost ?? 0))
  const missing = lines.filter((l) => l.source === 'missing').length
  const total = ingredientsTotal
  return {
    lines,
    total,
    perServing: r.servings ? total / r.servings : total,
    filming: r.filmingCost ?? 0,
    withFilming: total + (r.filmingCost ?? 0),
    missing,
    complete: missing === 0,
  }
}

export function recipeToText(r: Recipe, units: 'metric' | 'us' = 'metric', fmt?: (q: number | null, u: string) => string) {
  const f = fmt ?? ((q, u) => (q == null ? '' : `${q} ${u}`.trim()))
  const lines = [r.title, '', t('Serves {servings} · Prep {prep} min · Cook {cook} min', { servings: r.servings, prep: r.prepMin, cook: r.cookMin }), '', t('INGREDIENTS')]
  let group: string | undefined
  for (const i of r.ingredients) {
    if (i.group && i.group !== group) {
      group = i.group
      lines.push('', i.group.toUpperCase())
    }
    lines.push(`- ${[f(i.quantity, i.unit), i.name].filter(Boolean).join(' ')}${i.note ? ` (${i.note})` : ''}`)
  }
  lines.push('', t('METHOD'))
  r.steps.forEach((s, i) => lines.push(`${i + 1}. ${s.text}`))
  if (r.tips.length) {
    lines.push('', t('TIPS'))
    r.tips.forEach((tt) => lines.push(`- ${tt}`))
  }
  void units
  return lines.join('\n')
}
