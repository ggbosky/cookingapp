/**
 * Cookflow Studio no longer ships demo content. Earlier versions could seed
 * sample records marked `isDemo`; these helpers remove them (once on start,
 * and on demand from Settings → Data, e.g. after restoring an old backup).
 */
import type { MediaAsset } from './schema'
import { TABLE_NAMES } from './schema'
import { storage } from './store'
import { fileStore } from './storage/files'

export async function countDemo() {
  let n = 0
  for (const tt of TABLE_NAMES) {
    if (tt === 'settings') continue
    n += ((await storage.getAll(tt)) as Array<{ isDemo?: boolean }>).filter((r) => r.isDemo).length
  }
  return n
}

export async function removeDemo() {
  const media = ((await storage.getAll('media')) as MediaAsset[]).filter((m) => m.isDemo)
  for (const m of media) if (m.storage) await fileStore.delete(m.storage).catch(() => undefined)
  for (const tt of TABLE_NAMES) {
    if (tt === 'settings') continue
    const rows = (await storage.getAll(tt)) as Array<{ id: string; isDemo?: boolean }>
    const ids = rows.filter((r) => r.isDemo).map((r) => r.id)
    if (ids.length) await storage.bulkDelete(tt, ids)
  }
  // unlink references from the user's own records to removed demo records
  const reels = await storage.getAll('reels')
  for (const r of reels) if (r.recipeId?.startsWith('demo_') || r.collaborationId?.startsWith('demo_')) await storage.put('reels', { ...r, recipeId: r.recipeId?.startsWith('demo_') ? undefined : r.recipeId, collaborationId: r.collaborationId?.startsWith('demo_') ? undefined : r.collaborationId })
  await storage.setMeta('demoSeeded', false)
}

/** One-time clean-up for people who loaded demo content in an earlier version. */
export async function purgeDemoOnce() {
  if (await storage.getMeta('demoPurged')) return
  if ((await countDemo()) > 0) await removeDemo()
  await storage.setMeta('demoPurged', true)
}
