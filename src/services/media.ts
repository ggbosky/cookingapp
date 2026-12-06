import type { MediaAsset, MediaCategory } from '@/data/schema'
import { repo } from '@/data/store'
import { fileStore, resolveUrl, revokeUrl } from '@/data/storage/files'
import { nowIso, uid } from '@/lib/utils'
import { t } from '@/i18n'

export const ACCEPTED_MEDIA = 'image/*,video/mp4,video/quicktime,video/webm,.mov,.mp4,.webm,audio/*'
export const MAX_FILE_BYTES = 4 * 1024 * 1024 * 1024

export function kindOf(file: { type: string; name: string }): MediaAsset['kind'] {
  if (file.type.startsWith('image/')) return 'image'
  if (file.type.startsWith('video/') || /\.(mov|mp4|webm|m4v)$/i.test(file.name)) return 'video'
  if (file.type.startsWith('audio/')) return 'audio'
  return 'other'
}

async function imageMeta(blob: Blob) {
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    const thumb = drawThumb(img, img.naturalWidth, img.naturalHeight)
    return { width: img.naturalWidth, height: img.naturalHeight, thumbnail: thumb }
  } finally {
    URL.revokeObjectURL(url)
  }
}

function drawThumb(src: CanvasImageSource, w: number, h: number, max = 360) {
  const s = Math.min(1, max / Math.max(w, h))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * s))
  c.height = Math.max(1, Math.round(h * s))
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.72)
}

export async function videoMeta(blob: Blob): Promise<{ width?: number; height?: number; durationSec?: number; thumbnail?: string }> {
  const url = URL.createObjectURL(blob)
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.preload = 'metadata'
  v.src = url
  try {
    await new Promise<void>((res, rej) => {
      v.onloadedmetadata = () => res()
      v.onerror = () => rej(new Error(t('Video format not supported by this browser')))
      setTimeout(() => rej(new Error(t('Timed out reading video'))), 15000)
    })
    const duration = Number.isFinite(v.duration) ? v.duration : undefined
    let thumbnail: string | undefined
    try {
      v.currentTime = Math.min(1, (duration ?? 2) / 3)
      await new Promise<void>((res) => {
        v.onseeked = () => res()
        setTimeout(res, 4000)
      })
      thumbnail = drawThumb(v, v.videoWidth, v.videoHeight)
    } catch {
      /* thumbnail optional */
    }
    return { width: v.videoWidth || undefined, height: v.videoHeight || undefined, durationSec: duration, thumbnail }
  } catch {
    return {}
  } finally {
    // detach before revoking, otherwise the element keeps requesting the revoked URL
    v.removeAttribute('src')
    v.load()
    URL.revokeObjectURL(url)
  }
}

export interface ImportDefaults {
  category?: MediaCategory
  recipeId?: string
  reelId?: string
  shotId?: string
  tags?: string[]
  footageCategory?: MediaAsset['footageCategory']
}

export async function importFile(file: File | Blob, name: string, defaults: ImportDefaults = {}): Promise<MediaAsset> {
  const type = file.type || (name.match(/\.mov$/i) ? 'video/quicktime' : '')
  const kind = kindOf({ type, name })
  if (kind === 'other') throw new Error(t('{name}: unsupported file type', { name }))
  if (file.size > MAX_FILE_BYTES) throw new Error(t('{name}: file is larger than 4 GB', { name }))
  const id = uid('med')
  const meta = kind === 'image' ? await imageMeta(file).catch(() => ({})) : kind === 'video' ? await videoMeta(file) : {}
  const storage = await fileStore.put(id, file)
  const category: MediaCategory = defaults.category ?? (kind === 'video' ? 'raw' : kind === 'audio' ? 'audio' : 'photo')
  const asset = await repo.create('media', {
    id,
    name,
    kind,
    mime: type || 'application/octet-stream',
    size: file.size,
    ...meta,
    category,
    footageCategory: defaults.footageCategory,
    tags: defaults.tags ?? [],
    recipeId: defaults.recipeId,
    reelId: defaults.reelId,
    shotId: defaults.shotId,
    status: 'new',
    favorite: false,
    notes: '',
    markers: [],
    storage,
    capturedAt: file instanceof File && file.lastModified ? new Date(file.lastModified).toISOString() : nowIso(),
  })
  return asset
}

export async function importFiles(files: FileList | File[], defaults: ImportDefaults = {}, onProgress?: (done: number, total: number) => void) {
  const list = Array.from(files)
  const ok: MediaAsset[] = []
  const errors: string[] = []
  let i = 0
  for (const f of list) {
    try {
      ok.push(await importFile(f, f.name, defaults))
    } catch (e) {
      errors.push(e instanceof Error ? e.message : t('{name}: import failed', { name: f.name }))
    }
    onProgress?.(++i, list.length)
  }
  return { ok, errors }
}

export async function saveGeneratedBlob(blob: Blob, name: string, defaults: ImportDefaults = {}) {
  return importFile(blob, name, defaults)
}

export async function getAssetBlob(asset: MediaAsset) {
  return fileStore.get(asset.storage)
}

export async function deleteAsset(asset: MediaAsset) {
  revokeUrl(asset.storage)
  await fileStore.delete(asset.storage)
  await repo.remove('media', asset.id)
  // unlink references
  const [recipes, reels, insp] = await Promise.all([repo.all('recipes'), repo.all('reels'), repo.all('inspiration')])
  for (const r of recipes) if (r.coverAssetId === asset.id) await repo.update('recipes', r.id, { coverAssetId: undefined })
  for (const r of reels) {
    if (r.coverAssetId === asset.id || r.edit?.clips.some((c) => c.assetId === asset.id) || r.cover?.sourceAssetId === asset.id) {
      await repo.update('reels', r.id, {
        coverAssetId: r.coverAssetId === asset.id ? undefined : r.coverAssetId,
        cover: r.cover && r.cover.sourceAssetId === asset.id ? { ...r.cover, sourceAssetId: undefined } : r.cover,
        edit: r.edit ? { ...r.edit, clips: r.edit.clips.filter((c) => c.assetId !== asset.id) } : r.edit,
      })
    }
  }
  for (const i of insp) if (i.assetId === asset.id) await repo.update('inspiration', i.id, { assetId: undefined })
}

export { resolveUrl }
