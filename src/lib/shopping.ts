/** Shopping list generation: scale, merge duplicates, subtract pantry, estimate costs. */
import type { InventoryItem, PriceEntry, Recipe, ShoppingCategory, ShoppingItem } from '@/data/schema'
import { categorizeIngredient } from './food'
import { estimateFromPriceBook, scaleIngredient } from './recipe'
import { humanize, toBase } from './units'
import { labelize, normalize, uniq } from './utils'
import { t } from '@/i18n'

export interface DraftItem {
  key: string
  name: string
  quantity: number | null
  unit: string
  category: ShoppingCategory
  recipeIds: string[]
  estCost?: number
  note?: string
}

function singular(n: string) {
  const s = normalize(n).replace(/\s+/g, ' ')
  return s.replace(/(ies)$/, 'y').replace(/(?<!s)s$/, '')
}

export function buildShoppingList(
  selections: Array<{ recipe: Recipe; servings: number }>,
  opts: { inventory?: InventoryItem[]; prices?: PriceEntry[]; subtractPantry?: boolean } = {},
): DraftItem[] {
  const map = new Map<string, DraftItem>()
  for (const { recipe, servings } of selections) {
    const f = servings / (recipe.servings || 1)
    for (const raw of recipe.ingredients) {
      if (raw.optional) continue
      const ing = scaleIngredient(raw, f)
      const base = ing.quantity != null ? toBase(ing.quantity, ing.unit) : null
      const key = `${singular(ing.name)}|${base ? base.unit : ing.unit || '-'}`
      const ex = map.get(key)
      if (ex) {
        if (ex.quantity != null && base) ex.quantity += base.q
        ex.recipeIds = uniq([...ex.recipeIds, recipe.id])
      } else {
        map.set(key, {
          key,
          name: ing.name,
          quantity: base ? base.q : null,
          unit: base ? base.unit : ing.unit,
          category: ing.category ?? categorizeIngredient(ing.name),
          recipeIds: [recipe.id],
        })
      }
    }
  }
  const out: DraftItem[] = []
  for (const item of map.values()) {
    let q = item.quantity
    let note: string | undefined
    if (opts.subtractPantry && opts.inventory?.length && q != null) {
      const inv = opts.inventory.find((i) => singular(i.name) === singular(item.name) || normalize(item.name).includes(normalize(i.name)))
      if (inv && inv.quantity != null) {
        const ib = toBase(inv.quantity, inv.unit)
        if (ib.unit === item.unit) {
          const left = q - ib.q
          note = t('{amount} {unit} already in pantry', { amount: Math.round(Math.min(ib.q, q)), unit: item.unit })
          q = left
        }
      }
    }
    if (q != null && q <= 0) continue
    const h = q != null ? humanize(q, item.unit) : { q: null, unit: item.unit }
    const estCost = h.q != null && opts.prices ? estimateFromPriceBook({ name: item.name, quantity: h.q, unit: h.unit }, opts.prices) : undefined
    out.push({ ...item, quantity: h.q, unit: h.unit, estCost, note })
  }
  return out.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
}

/** Merge draft items into an existing list (same name+unit get combined). */
export function mergeIntoList(existing: ShoppingItem[], drafts: DraftItem[]) {
  const updates: ShoppingItem[] = []
  const creates: DraftItem[] = []
  for (const d of drafts) {
    const match = existing.find((e) => !e.checked && singular(e.name) === singular(d.name) && toBase(1, e.unit).unit === toBase(1, d.unit).unit)
    if (match) {
      const a = match.quantity != null ? toBase(match.quantity, match.unit).q : null
      const b = d.quantity != null ? toBase(d.quantity, d.unit).q : null
      const total = a != null && b != null ? a + b : (a ?? b)
      const h = total != null ? humanize(total, toBase(1, d.unit).unit) : { q: null, unit: d.unit }
      updates.push({ ...match, quantity: h.q, unit: h.unit, recipeIds: uniq([...match.recipeIds, ...d.recipeIds]), estCost: (match.estCost ?? 0) + (d.estCost ?? 0) || undefined })
    } else creates.push(d)
  }
  return { updates, creates }
}

export function shoppingListText(items: ShoppingItem[], fmt: (q: number | null, u: string) => string) {
  const byCat = new Map<string, ShoppingItem[]>()
  for (const i of items) {
    if (!byCat.has(i.category)) byCat.set(i.category, [])
    byCat.get(i.category)!.push(i)
  }
  const lines: string[] = [t('Shopping list'), '']
  for (const [cat, list] of byCat) {
    lines.push(labelize(cat).toUpperCase())
    for (const i of list) lines.push(`${i.checked ? '[x]' : '[ ]'} ${[fmt(i.quantity, i.unit), i.name].filter(Boolean).join(' ')}`)
    lines.push('')
  }
  return lines.join('\n')
}
