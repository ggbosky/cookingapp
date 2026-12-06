import type { Recipe } from '@/data/schema'
import { getSettings, repo } from '@/data/store'
import type { RecipeDraft } from '@/ai/types'
import { buildShoppingList, mergeIntoList } from '@/lib/shopping'
import { labelize, nowIso } from '@/lib/utils'
import { t } from '@/i18n'

export function emptyRecipe(servings = 4): Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    title: '',
    description: '',
    categories: [],
    servings,
    prepMin: 0,
    cookMin: 0,
    difficulty: 'easy',
    ingredients: [],
    steps: [],
    notes: '',
    tips: [],
    substitutions: [],
    tags: [],
    status: 'draft',
    favorite: false,
    source: { type: 'manual' },
    history: [],
  }
}

export async function createRecipeFromDraft(draft: RecipeDraft, source: Recipe['source'], needsVerification: boolean) {
  return repo.create('recipes', {
    ...emptyRecipe(draft.servings),
    ...draft,
    status: 'draft',
    source,
    needsVerification,
    history: [{ at: nowIso(), summary: t('Created ({source})', { source: labelize(source.type) }) }],
  })
}

export function describeChanges(before: Recipe, after: Recipe) {
  const ch: string[] = []
  if (before.title !== after.title) ch.push('title')
  if (before.servings !== after.servings) ch.push(`servings ${before.servings}→${after.servings}`)
  if (JSON.stringify(before.ingredients) !== JSON.stringify(after.ingredients)) ch.push('ingredients')
  if (JSON.stringify(before.steps) !== JSON.stringify(after.steps)) ch.push('method')
  if (before.prepMin !== after.prepMin || before.cookMin !== after.cookMin || before.restMin !== after.restMin) ch.push('times')
  if (before.notes !== after.notes || JSON.stringify(before.tips) !== JSON.stringify(after.tips)) ch.push('notes')
  if (before.status !== after.status) ch.push(`status → ${after.status}`)
  if (before.coverAssetId !== after.coverAssetId) ch.push('cover photo')
  if (JSON.stringify(before.tags) !== JSON.stringify(after.tags) || JSON.stringify(before.categories) !== JSON.stringify(after.categories)) ch.push('tags/categories')
  return ch
}

export async function saveRecipe(next: Recipe) {
  const before = await repo.get('recipes', next.id)
  if (!before) return repo.create('recipes', next)
  const ch = describeChanges(before, next)
  const history = ch.length ? [...next.history, { at: nowIso(), summary: `Edited: ${ch.join(', ')}` }].slice(-50) : next.history
  return repo.put('recipes', { ...next, history })
}

export async function deleteRecipe(id: string) {
  const [reels, collections, shopping, media, insp, hooks, perf] = await Promise.all([repo.all('reels'), repo.all('collections'), repo.all('shopping'), repo.all('media'), repo.all('inspiration'), repo.all('hooks'), repo.all('performance')])
  for (const r of reels.filter((r) => r.recipeId === id)) await repo.update('reels', r.id, { recipeId: undefined })
  for (const c of collections.filter((c) => c.recipeIds.includes(id))) await repo.update('collections', c.id, { recipeIds: c.recipeIds.filter((x) => x !== id) })
  for (const s of shopping.filter((s) => s.recipeIds.includes(id))) await repo.update('shopping', s.id, { recipeIds: s.recipeIds.filter((x) => x !== id) })
  for (const m of media.filter((m) => m.recipeId === id)) await repo.update('media', m.id, { recipeId: undefined })
  for (const i of insp.filter((i) => i.linkedRecipeId === id)) await repo.update('inspiration', i.id, { linkedRecipeId: undefined })
  for (const h of hooks.filter((h) => h.recipeId === id)) await repo.update('hooks', h.id, { recipeId: undefined })
  for (const p of perf.filter((p) => p.recipeId === id)) await repo.update('performance', p.id, { recipeId: undefined })
  await repo.remove('recipes', id)
}

export async function duplicateRecipe(r: Recipe) {
  return repo.create('recipes', { ...r, id: undefined, isDemo: undefined, title: t('{title} (copy)', { title: r.title }), status: 'draft', history: [{ at: nowIso(), summary: t('Duplicated from “{title}”', { title: r.title }) }] } as any)
}

/** Adds scaled ingredients of recipes to the shopping list, merging duplicates. */
export async function addToShoppingList(selections: Array<{ recipe: Recipe; servings: number }>, subtractPantry = true) {
  const [inventory, prices, existing] = await Promise.all([repo.all('inventory'), repo.all('prices'), repo.all('shopping')])
  const drafts = buildShoppingList(selections, { inventory, prices, subtractPantry })
  const { updates, creates } = mergeIntoList(existing, drafts)
  await repo.bulkPut('shopping', updates.map((u) => ({ ...u, updatedAt: nowIso() })))
  for (const d of creates) {
    await repo.create('shopping', { name: d.name, quantity: d.quantity, unit: d.unit, category: d.category, checked: false, recipeIds: d.recipeIds, manual: false, estCost: d.estCost, note: d.note })
  }
  return { added: creates.length, merged: updates.length }
}

export async function currency() {
  return (await getSettings('profile')).currency
}
