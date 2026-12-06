/**
 * Filming-order optimisation.
 * Final order = how the edit reads. Filming order = what is fastest to shoot:
 *  1. Raw-ingredient beauty shots first (everything is still pristine).
 *  2. Process shots follow the recipe (you cannot film them out of order),
 *     but consecutive shots with the same setup/angle are grouped so the
 *     tripod and light are moved as little as possible.
 *  3. Passive waits (oven, fridge) are used to shoot B-roll.
 *  4. Hero, serving and hook shots need the finished dish → shot last,
 *     grouped by angle.
 */

import type { Shot, ShotPhase } from '@/data/schema'
import { t } from '@/i18n'

const ANGLE_RANK: Record<string, number> = { 'top-down': 0, '45-degree': 1, 'eye-level': 2, side: 3, 'close-up': 4, macro: 5, 'over-shoulder': 6, pov: 7 }

export function sortFinal(shots: Shot[]) {
  return shots.slice().sort((a, b) => a.finalOrder - b.finalOrder)
}

export function sortFilming(shots: Shot[]) {
  return shots.slice().sort((a, b) => a.filmingOrder - b.filmingOrder)
}

export function computeFilmingOrder(shots: Shot[]): Array<{ id: string; filmingOrder: number; reason: string }> {
  const ordered = sortFinal(shots)
  const ingredientShots = ordered.filter((s) => s.phase === 'ingredients')
  const processPhases: ShotPhase[] = ['prep', 'cooking', 'baking', 'assembly']
  const process = ordered.filter((s) => processPhases.includes(s.phase))
  const broll = ordered.filter((s) => s.phase === 'b-roll')
  const finished = ordered.filter((s) => ['serving', 'final', 'hook'].includes(s.phase))

  const byAngle = (a: Shot, b: Shot) => (ANGLE_RANK[a.angle] ?? 9) - (ANGLE_RANK[b.angle] ?? 9) || a.finalOrder - b.finalOrder

  // group process shots: keep recipe phase order, inside a phase group by setup
  const processGrouped: Shot[] = []
  for (const ph of processPhases) {
    const inPhase = process.filter((s) => s.phase === ph)
    const setups: string[] = []
    for (const s of inPhase) if (!setups.includes(s.setup)) setups.push(s.setup)
    for (const st of setups) processGrouped.push(...inPhase.filter((s) => s.setup === st))
  }

  const plan: Array<{ shot: Shot; reason: string }> = [
    ...ingredientShots.sort(byAngle).map((shot) => ({ shot, reason: t('Ingredients are untouched — shoot all flat-lays together') })),
    ...processGrouped.map((shot) => ({ shot, reason: t('Process shot — follows the recipe; grouped by setup “{setup}”', { setup: shot.setup }) })),
    ...broll.map((shot) => ({ shot, reason: t('B-roll — shoot during oven/fridge waiting time') })),
    ...finished.sort(byAngle).map((shot) => ({ shot, reason: t('Needs the finished dish — grouped by camera angle') })),
  ]
  // anything unclassified keeps final order at the end
  const used = new Set(plan.map((p) => p.shot.id))
  for (const s of ordered) if (!used.has(s.id)) plan.push({ shot: s, reason: t('Kept in final order') })
  return plan.map((p, i) => ({ id: p.shot.id, filmingOrder: i, reason: p.reason }))
}

export function setupChanges(shots: Shot[]) {
  let changes = 0
  for (let i = 1; i < shots.length; i++) {
    if (shots[i].setup !== shots[i - 1].setup || shots[i].angle !== shots[i - 1].angle) changes++
  }
  return changes
}

export function shotlistStats(shots: Shot[]) {
  const done = shots.filter((s) => s.status === 'done').length
  const retake = shots.filter((s) => s.status === 'retake').length
  const skipped = shots.filter((s) => s.status === 'skipped').length
  const todo = shots.length - done - skipped
  const seconds = shots.reduce((a, s) => a + s.durationSec, 0)
  return { total: shots.length, done, retake, skipped, todo, seconds, progress: shots.length ? done / shots.length : 0 }
}
