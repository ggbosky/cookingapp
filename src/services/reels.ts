import type { Recipe, ReelProject, ReelSettings, Shot } from '@/data/schema'
import { getSettings, repo } from '@/data/store'
import { buildContext, getAI } from '@/ai'
import { storyboardFromShots } from '@/ai/local/reels'
import { computeFilmingOrder } from '@/lib/filming'
import { nowIso, uid } from '@/lib/utils'
import type { ShotDraft } from '@/ai/types'
import { t } from '@/i18n'

export async function defaultReelSettings(): Promise<ReelSettings> {
  const p = await getSettings('profile')
  return {
    platform: p.platforms[0] ?? 'instagram',
    targetLengthSec: p.preferredVideoLengthSec || 30,
    videoType: 'tutorial',
    editStyle: 'fast-cuts',
    pace: 'medium',
    hookStyle: 'visual',
    orientation: '9:16',
    visualStyle: p.visualStyle,
  }
}

export function shotsFromDrafts(reelId: string, drafts: ShotDraft[], isDemo = false): Shot[] {
  const now = nowIso()
  const base: Shot[] = drafts.map((d, i) => ({
    ...d,
    id: uid('sho'),
    reelId,
    createdAt: now,
    updatedAt: now,
    isDemo: isDemo || undefined,
    finalOrder: i,
    filmingOrder: i,
    status: 'todo',
    takeNote: '',
  }))
  const order = computeFilmingOrder(base)
  return base.map((s) => ({ ...s, filmingOrder: order.find((o) => o.id === s.id)!.filmingOrder }))
}

export interface CreateReelOptions {
  title?: string
  settings?: Partial<ReelSettings>
  generate?: boolean
  publishDate?: string
  filmingDate?: string
  status?: ReelProject['status']
  collaborationId?: string
}

/** Recipe → Reel project with concept, recipe-specific shotlist (+filming order) and storyboard. */

export async function createReelFromRecipe(recipe: Recipe | undefined, opts: CreateReelOptions = {}) {
  const settings = { ...(await defaultReelSettings()), ...opts.settings }
  const reel = await repo.create('reels', {
    title: opts.title ?? (recipe ? recipe.title : t('Untitled reel')),
    recipeId: recipe?.id,
    status: opts.status ?? (opts.filmingDate || opts.publishDate ? 'planned' : 'idea'),
    settings,
    storyboard: [],
    notes: '',
    filmingNotes: '',
    publishDate: opts.publishDate,
    filmingDate: opts.filmingDate,
    collaborationId: opts.collaborationId,
  })
  let generatedWith: string | undefined
  let warning: string | undefined
  if (recipe && opts.generate !== false) {
    try {
      const res = await generateForReel(reel, recipe)
      generatedWith = res.provider
    } catch (e) {
      warning = e instanceof Error ? e.message : t('Generation failed')
    }
  }
  return { reel: (await repo.get('reels', reel.id))!, generatedWith, warning }
}

export async function generateForReel(reel: ReelProject, recipe: Recipe, parts: { concept?: boolean; shots?: boolean } = { concept: true, shots: true }) {
  const ai = await getAI()
  const ctx = await buildContext()
  const patch: Partial<ReelProject> = {}
  if (parts.concept) patch.concept = await ai.generateReelConcept(recipe, reel.settings, ctx)
  if (parts.shots) {
    const drafts = await ai.generateShotlist(recipe, reel.settings, ctx)
    const old = (await repo.all('shots')).filter((s) => s.reelId === reel.id)
    await repo.bulkRemove('shots', old.map((s) => s.id))
    const shots = shotsFromDrafts(reel.id, drafts)
    await repo.bulkPut('shots', shots)
    patch.storyboard = storyboardFromShots(shots, recipe)
  }
  await repo.update('reels', reel.id, patch)
  return { provider: ai.label, isAI: ai.isAI }
}

export async function reorderShots(shots: Shot[], key: 'finalOrder' | 'filmingOrder') {
  await repo.bulkPut('shots', shots.map((s, i) => ({ ...s, [key]: i, updatedAt: nowIso() })))
}

export async function optimizeFilmingOrder(reelId: string) {
  const shots = (await repo.all('shots')).filter((s) => s.reelId === reelId)
  const order = computeFilmingOrder(shots)
  await repo.bulkPut('shots', shots.map((s) => ({ ...s, filmingOrder: order.find((o) => o.id === s.id)!.filmingOrder, updatedAt: nowIso() })))
  return order
}

export async function deleteReel(reelId: string) {
  const [shots, hooks, media, events, perf, plans, collabs, insp] = await Promise.all([repo.all('shots'), repo.all('hooks'), repo.all('media'), repo.all('events'), repo.all('performance'), repo.all('plans'), repo.all('collaborations'), repo.all('inspiration')])
  await repo.bulkRemove('shots', shots.filter((s) => s.reelId === reelId).map((s) => s.id))
  await repo.bulkRemove('events', events.filter((e) => e.reelId === reelId).map((e) => e.id))
  for (const h of hooks.filter((h) => h.reelId === reelId)) await repo.update('hooks', h.id, { reelId: undefined })
  for (const m of media.filter((m) => m.reelId === reelId)) await repo.update('media', m.id, { reelId: undefined, shotId: undefined })
  for (const p of perf.filter((p) => p.reelId === reelId)) await repo.update('performance', p.id, { reelId: undefined })
  for (const p of plans.filter((p) => p.reelIds.includes(reelId))) await repo.update('plans', p.id, { reelIds: p.reelIds.filter((x) => x !== reelId) })
  for (const c of collabs.filter((c) => c.reelIds.includes(reelId))) await repo.update('collaborations', c.id, { reelIds: c.reelIds.filter((x) => x !== reelId) })
  for (const i of insp.filter((i) => i.linkedReelId === reelId)) await repo.update('inspiration', i.id, { linkedReelId: undefined })
  await repo.remove('reels', reelId)
}

export async function duplicateReel(reel: ReelProject) {
  const copy = await repo.create('reels', { ...reel, id: undefined, isDemo: undefined, title: reel.title + ' (copy)', status: 'idea', publishDate: undefined, filmingDate: undefined, publishedUrl: undefined } as any)
  const shots = (await repo.all('shots')).filter((s) => s.reelId === reel.id)
  await repo.bulkPut('shots', shots.map((s) => ({ ...s, id: uid('sho'), reelId: copy.id, status: 'todo' as const, isDemo: undefined, takeNote: '', doneAt: undefined })))
  return copy
}
