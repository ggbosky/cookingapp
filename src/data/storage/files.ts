import type { StorageRef } from '../schema'
import { dexie } from './dexie'
import type { FileStore } from './types'

const DIR = 'cookflow-media'

async function opfsDir(): Promise<FileSystemDirectoryHandle | null> {
  try {
    if (!('storage' in navigator) || !navigator.storage.getDirectory) return null
    const root = await navigator.storage.getDirectory()
    return await root.getDirectoryHandle(DIR, { create: true })
  } catch {
    return null
  }
}

async function opfsWritable(): Promise<boolean> {
  const dir = await opfsDir()
  if (!dir) return false
  try {
    const fh = await dir.getFileHandle('.probe', { create: true })
    // createWritable is not available in every browser (e.g. older Safari)
    if (typeof (fh as any).createWritable !== 'function') return false
    const w = await (fh as any).createWritable()
    await w.write(new Blob(['ok']))
    await w.close()
    return true
  } catch {
    return false
  }
}

export function staticUrl(path: string) {
  if (/^(https?:|data:|blob:)/.test(path)) return path
  return import.meta.env.BASE_URL + path.replace(/^\//, '')
}

class HybridFileStore implements FileStore {
  backend: 'opfs' | 'idb' = 'idb'
  private ready: Promise<void>
  constructor() {
    this.ready = opfsWritable().then((ok) => {
      this.backend = ok ? 'opfs' : 'idb'
    })
  }
  async put(id: string, blob: Blob): Promise<StorageRef> {
    await this.ready
    if (this.backend === 'opfs') {
      const dir = (await opfsDir())!
      const fh = await dir.getFileHandle(id, { create: true })
      const w = await (fh as any).createWritable()
      await w.write(blob)
      await w.close()
      return { type: 'opfs', ref: id }
    }
    await dexie.blobs.put({ id, blob })
    return { type: 'idb', ref: id }
  }
  async get(ref: StorageRef): Promise<Blob | undefined> {
    await this.ready
    switch (ref.type) {
      case 'opfs': {
        const dir = await opfsDir()
        if (!dir) return undefined
        try {
          const fh = await dir.getFileHandle(ref.ref)
          return await fh.getFile()
        } catch {
          return undefined
        }
      }
      case 'idb':
        return (await dexie.blobs.get(ref.ref))?.blob
      case 'url': {
        try {
          const r = await fetch(staticUrl(ref.ref))
          return r.ok ? await r.blob() : undefined
        } catch {
          return undefined
        }
      }
      case 'external':
        return undefined
    }
  }
  async delete(ref: StorageRef) {
    if (ref.type === 'opfs') {
      const dir = await opfsDir()
      await dir?.removeEntry(ref.ref).catch(() => undefined)
    } else if (ref.type === 'idb') {
      await dexie.blobs.delete(ref.ref)
    }
  }
  async estimate() {
    try {
      const est = await navigator.storage?.estimate?.()
      const persisted = await navigator.storage?.persisted?.()
      return { usage: est?.usage, quota: est?.quota, persisted }
    } catch {
      return {}
    }
  }
}

export const fileStore: FileStore = new HybridFileStore()

/* ── Object URL cache so the same file is not re-read for every thumbnail ── */
const urlCache = new Map<string, Promise<string | undefined>>()

export function refKey(ref: StorageRef) {
  return `${ref.type}:${ref.ref}`
}

export function resolveUrl(ref: StorageRef): Promise<string | undefined> {
  if (ref.type === 'url') return Promise.resolve(staticUrl(ref.ref))
  const k = refKey(ref)
  let p = urlCache.get(k)
  if (!p) {
    p = fileStore.get(ref).then((b) => (b ? URL.createObjectURL(b) : undefined))
    urlCache.set(k, p)
  }
  return p
}

export function revokeUrl(ref: StorageRef) {
  const k = refKey(ref)
  const p = urlCache.get(k)
  if (p) {
    p.then((u) => u && URL.revokeObjectURL(u))
    urlCache.delete(k)
  }
}

export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      return await navigator.storage.persist()
    }
    return true
  } catch {
    return false
  }
}
