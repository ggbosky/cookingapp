import JSZip from 'jszip'
import { APP_ID, DATA_SCHEMA_VERSION, TABLE_NAMES, TABLE_SCHEMAS, type MediaAsset, type TableName } from '@/data/schema'
import { migrate, type TableDump } from '@/data/migrations'
import { saveSettings, storage } from '@/data/store'
import { fileStore } from '@/data/storage/files'
import { nowIso } from '@/lib/utils'

export interface BackupManifest {
  app: typeof APP_ID
  schemaVersion: number
  exportedAt: string
  appVersion: string
  counts: Partial<Record<TableName, number>>
  mediaFiles: number
  includesMedia: boolean
}

export async function dumpAll(): Promise<TableDump> {
  const out: TableDump = {}
  for (const t of TABLE_NAMES) {
    let rows = (await storage.getAll(t)) as any[]
    // never export the API key
    if (t === 'settings') rows = rows.map((r) => (r.id === 'ai' ? { ...r, anthropicApiKey: undefined } : r))
    out[t] = rows
  }
  return out
}

function manifestFor(data: TableDump, mediaFiles: number, includesMedia: boolean): BackupManifest {
  return {
    app: APP_ID,
    schemaVersion: DATA_SCHEMA_VERSION,
    exportedAt: nowIso(),
    appVersion: '1.0.0',
    counts: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v?.length ?? 0])),
    mediaFiles,
    includesMedia,
  }
}

export async function exportJSON(): Promise<Blob> {
  const data = await dumpAll()
  const payload = { manifest: manifestFor(data, 0, false), data }
  return new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' })
}

export async function exportZip(includeMedia: boolean, onProgress?: (msg: string) => void): Promise<Blob> {
  const data = await dumpAll()
  const zip = new JSZip()
  let mediaFiles = 0
  if (includeMedia) {
    const folder = zip.folder('media')!
    const assets = (data.media ?? []) as MediaAsset[]
    for (const a of assets) {
      if (a.storage.type === 'url' || a.storage.type === 'external') continue
      onProgress?.(`Packing ${a.name}`)
      const blob = await fileStore.get(a.storage)
      if (blob) {
        folder.file(a.id, blob)
        mediaFiles++
      }
    }
  }
  zip.file('manifest.json', JSON.stringify(manifestFor(data, mediaFiles, includeMedia), null, 1))
  zip.file('data.json', JSON.stringify(data))
  zip.file('README.txt', 'Cookflow Studio backup.\nImport it in Settings → Data → Restore.\nmanifest.json describes the content; data.json holds all records; media/ holds your photos and videos.\nAPI keys are never included in backups.')
  onProgress?.('Compressing…')
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }, (m) => onProgress?.(`Compressing ${Math.round(m.percent)}%`))
}

export interface ImportReport {
  manifest: BackupManifest
  valid: Partial<Record<TableName, number>>
  invalid: Array<{ table: TableName; id?: string; error: string }>
  migrationsApplied: number[]
  mediaRestored: number
  mediaMissing: number
}

export interface ParsedBackup {
  manifest: BackupManifest
  data: TableDump
  zip?: JSZip
}

export async function readBackup(file: File): Promise<ParsedBackup> {
  const isZip = file.name.toLowerCase().endsWith('.zip') || file.type.includes('zip')
  if (isZip) {
    let zip: JSZip
    try {
      zip = await JSZip.loadAsync(file)
    } catch {
      throw new Error('This file is not a valid ZIP archive.')
    }
    const mf = zip.file('manifest.json')
    const df = zip.file('data.json')
    if (!mf || !df) throw new Error('This ZIP is not a Cookflow Studio backup (manifest.json or data.json missing).')
    const manifest = JSON.parse(await mf.async('string'))
    const data = JSON.parse(await df.async('string'))
    checkManifest(manifest)
    return { manifest, data, zip }
  }
  let parsed: any
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    throw new Error('This file is not valid JSON.')
  }
  if (!parsed?.manifest || !parsed?.data) throw new Error('This JSON is not a Cookflow Studio backup.')
  checkManifest(parsed.manifest)
  return { manifest: parsed.manifest, data: parsed.data }
}

function checkManifest(m: any) {
  if (m?.app !== APP_ID) throw new Error('This backup belongs to a different application.')
  if (typeof m.schemaVersion !== 'number') throw new Error('The backup has no data version.')
}

export function validateBackup(parsed: ParsedBackup) {
  const { data, applied } = migrate(parsed.data, parsed.manifest.schemaVersion)
  const valid: TableDump = {}
  const counts: Partial<Record<TableName, number>> = {}
  const invalid: ImportReport['invalid'] = []
  for (const t of TABLE_NAMES) {
    const rows = (data[t] ?? []) as any[]
    if (!Array.isArray(rows)) {
      invalid.push({ table: t, error: 'not a list' })
      continue
    }
    const ok: unknown[] = []
    for (const row of rows) {
      const res = (TABLE_SCHEMAS[t] as any).safeParse(row)
      if (res.success) ok.push(res.data)
      else invalid.push({ table: t, id: row?.id, error: res.error.issues.slice(0, 2).map((i: any) => `${i.path.join('.')}: ${i.message}`).join('; ') })
    }
    valid[t] = ok
    counts[t] = ok.length
  }
  return { valid, counts, invalid, applied }
}

export async function applyBackup(parsed: ParsedBackup, mode: 'replace' | 'merge', onProgress?: (msg: string) => void): Promise<ImportReport> {
  const { valid, counts, invalid, applied } = validateBackup(parsed)
  const currentAi = (await storage.get('settings', 'ai')) as any
  let mediaRestored = 0
  let mediaMissing = 0
  // Restore media files first (so records never point at missing files when possible)
  const assets = (valid.media ?? []) as MediaAsset[]
  const restoredAssets: MediaAsset[] = []
  for (const a of assets) {
    if (a.storage.type === 'url') {
      restoredAssets.push(a)
      continue
    }
    const entry = parsed.zip?.file(`media/${a.id}`)
    if (entry) {
      onProgress?.(`Restoring ${a.name}`)
      const blob = new Blob([await entry.async('arraybuffer')], { type: a.mime })
      const ref = await fileStore.put(a.id, blob)
      restoredAssets.push({ ...a, storage: ref })
      mediaRestored++
    } else {
      const existing = await fileStore.get(a.storage)
      if (!existing) mediaMissing++
      restoredAssets.push(a)
    }
  }
  valid.media = restoredAssets
  await storage.transaction(async () => {
    for (const t of TABLE_NAMES) {
      if (mode === 'replace') await storage.clear(t)
      const rows = (valid[t] ?? []) as any[]
      if (rows.length) await storage.bulkPut(t, rows)
    }
  })
  // keep the API key that lives only on this device
  if (currentAi?.anthropicApiKey) await saveSettings('ai', { anthropicApiKey: currentAi.anthropicApiKey })
  return { manifest: parsed.manifest, valid: counts, invalid, migrationsApplied: applied, mediaRestored, mediaMissing }
}

export async function resetAll() {
  const media = (await storage.getAll('media')) as MediaAsset[]
  for (const m of media) await fileStore.delete(m.storage).catch(() => undefined)
  await storage.transaction(async () => {
    for (const t of TABLE_NAMES) await storage.clear(t)
  })
  await storage.setMeta('demoSeeded', false)
}
