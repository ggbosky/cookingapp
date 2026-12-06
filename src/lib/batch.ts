/**
 * Batch filming planner — turns several recipes into a single-day schedule.
 * Heuristics (transparent, rule-based):
 *  - One combined shopping trip and one shared mise-en-place block.
 *  - Recipes with long passive steps (chill/rise/set) start first so the
 *    waiting happens in parallel with other work.
 *  - Oven steps are serialised (one oven), stove work can overlap with waits.
 *  - Ingredient flat-lays for all recipes are shot in one setup.
 *  - Hero shots are grouped at the end of the day, in window-light order.
 */

import type { BatchSlot, Recipe } from '@/data/schema'
import { OVEN_KEYWORDS, PASSIVE_KEYWORDS, STOVE_KEYWORDS } from './food'
import { normalize, uid, uniq } from './utils'
import { t } from '@/i18n'

export interface BatchAnalysis {
  sharedIngredients: Array<{ name: string; recipeIds: string[] }>
  passiveMinutes: Record<string, number>
  ovenMinutes: Record<string, number>
  activeMinutes: Record<string, number>
  equipment: string[]
}

export function analyzeBatch(recipes: Recipe[]): BatchAnalysis {
  const ingMap = new Map<string, Set<string>>()
  const passiveMinutes: Record<string, number> = {}
  const ovenMinutes: Record<string, number> = {}
  const activeMinutes: Record<string, number> = {}
  const equipment = new Set<string>()
  for (const r of recipes) {
    for (const i of r.ingredients) {
      const k = normalize(i.name).replace(/s$/, '')
      if (!ingMap.has(k)) ingMap.set(k, new Set())
      ingMap.get(k)!.add(r.id)
    }
    let passive = 0
    let oven = 0
    for (const s of r.steps) {
      const d = s.durationMin ?? 0
      if (OVEN_KEYWORDS.test(s.text)) {
        oven += d
        equipment.add(t('Oven'))
      } else if (PASSIVE_KEYWORDS.test(s.text)) passive += d
      if (STOVE_KEYWORDS.test(s.text)) equipment.add(t('Stovetop'))
      if (/mixer|whisk|beat/i.test(s.text)) equipment.add(t('Mixer / whisk'))
      if (/blend/i.test(s.text)) equipment.add(t('Blender'))
    }
    passive = Math.max(passive, r.restMin ?? 0)
    passiveMinutes[r.id] = passive
    ovenMinutes[r.id] = Math.min(oven || 0, r.cookMin || oven)
    activeMinutes[r.id] = Math.max(15, (r.prepMin || 0) + Math.max(0, (r.cookMin || 0) - (ovenMinutes[r.id] || 0)))
  }
  const sharedIngredients = Array.from(ingMap, ([name, ids]) => ({ name, recipeIds: Array.from(ids) }))
    .filter((x) => x.recipeIds.length > 1)
    .sort((a, b) => b.recipeIds.length - a.recipeIds.length)
  return { sharedIngredients, passiveMinutes, ovenMinutes, activeMinutes, equipment: Array.from(equipment) }
}

export function planBatchDay(recipes: Recipe[], opts: { includeShopping: boolean; shotsPerRecipe?: Record<string, number> } = { includeShopping: true }): { slots: BatchSlot[]; analysis: BatchAnalysis; totalMinutes: number } {
  const a = analyzeBatch(recipes)
  const slots: BatchSlot[] = []
  let tt = 0
  const add = (s: Omit<BatchSlot, 'id'>) => {
    const slot = { ...s, id: uid('slot') }
    slots.push(slot)
    return slot
  }
  if (opts.includeShopping) {
    add({ start: tt, duration: 45, title: t('Combined shopping trip'), detail: t('One trip for every recipe — use the merged shopping list.'), kind: 'shopping', recipeIds: recipes.map((r) => r.id) })
    tt += 45
  }
  add({ start: tt, duration: 20, title: t('Set up the studio'), detail: t('Clear the counter, set tripod and main light, clean surfaces, charge batteries, free phone storage.'), kind: 'setup', recipeIds: [] })
  tt += 20
  const flatlayDuration = 10 + recipes.length * 8
  add({ start: tt, duration: flatlayDuration, title: t('Ingredient flat-lays (all recipes)'), detail: t('Shoot every ingredient shot while the table is set — one top-down setup, swap ingredient groups per recipe.'), kind: 'film', recipeIds: recipes.map((r) => r.id) })
  tt += flatlayDuration
  const shared = a.sharedIngredients.slice(0, 6).map((s) => s.name)
  const mise = 15 + recipes.length * 10
  add({ start: tt, duration: mise, title: t('Shared mise en place'), detail: shared.length ? t('Weigh and prep shared ingredients once: {items}.', { items: shared.join(', ') }) : t('Weigh and portion ingredients for all recipes into labelled bowls.'), kind: 'prep', recipeIds: recipes.map((r) => r.id) })
  tt += mise

  // Order: longest passive time first, then oven, then quick ones
  const order = recipes.slice().sort((x, y) => (a.passiveMinutes[y.id] || 0) - (a.passiveMinutes[x.id] || 0) || (a.ovenMinutes[y.id] || 0) - (a.ovenMinutes[x.id] || 0))
  let ovenFreeAt = 0
  const readyAt: Record<string, number> = {}
  for (const r of order) {
    const active = a.activeMinutes[r.id]
    add({ start: tt, duration: active, title: t('Cook & film process — {title}', { title: r.title }), detail: t('Film process shots as you cook (follow the filming order in the shotlist).'), kind: 'cook', recipeIds: [r.id] })
    tt += active
    const oven = a.ovenMinutes[r.id] || 0
    let doneAt = tt
    if (oven) {
      const start = Math.max(tt, ovenFreeAt)
      add({ start, duration: oven, title: t('Oven — {title}', { title: r.title }), detail: t('Passive: use this time for the next recipe or B-roll. Film the oven door / rising shot near the end.'), kind: 'passive', recipeIds: [r.id] })
      ovenFreeAt = start + oven
      doneAt = ovenFreeAt
    }
    const passive = a.passiveMinutes[r.id] || 0
    if (passive) {
      add({ start: doneAt, duration: passive, title: t('Chill / rest — {title}', { title: r.title }), detail: passive >= 240 ? t('Long rest — consider preparing this the day before (“swap” version) and filming the finished one.') : t('Passive time runs in parallel with other recipes.'), kind: 'passive', recipeIds: [r.id] })
      doneAt += passive
    }
    readyAt[r.id] = doneAt
  }
  const lastActive = tt
  const heroStart = Math.max(lastActive, ...Object.values(readyAt))
  const brollGap = heroStart - lastActive
  if (brollGap >= 15) {
    add({ start: lastActive, duration: Math.min(brollGap, 45), title: t('B-roll & cleanup while waiting'), detail: t('Hands, textures, steam, pouring, the kitchen ambience. Wash up as you go.'), kind: 'cleanup', recipeIds: [] })
  }
  const heroDur = 15 + recipes.length * 15
  const heroOrder = recipes.slice().sort((x, y) => readyAt[x.id] - readyAt[y.id])
  add({ start: heroStart, duration: heroDur, title: t('Hero & hook shots (finished dishes)'), detail: t('Plate and shoot in this order: {order}. Keep one styling setup, swap plates.', { order: heroOrder.map((r) => r.title).join(' → ') }), kind: 'film', recipeIds: heroOrder.map((r) => r.id) })
  add({ start: heroStart + heroDur, duration: 30, title: t('Wrap & back up footage'), detail: t('Import footage into Cookflow, tag clips to shots, mark retakes.'), kind: 'cleanup', recipeIds: [] })
  const totalMinutes = heroStart + heroDur + 30
  return { slots: slots.sort((x, y) => x.start - y.start), analysis: a, totalMinutes }
}

export function slotTime(startTime: string, offsetMin: number) {
  const [h, m] = startTime.split(':').map(Number)
  const total = h * 60 + m + offsetMin
  const hh = Math.floor(total / 60) % 24
  const mm = total % 60
  return `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`
}

export { uniq }
