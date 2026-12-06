/**
 * Reactive data access on top of the StorageAdapter.
 * Each table is mirrored in a small in-memory cache that is kept live
 * via the adapter's observe() — so every screen sees the same data and
 * navigation never shows stale or missing records.
 */
import { useMemo, useSyncExternalStore } from 'react'
import { nowIso, uid } from '@/lib/utils'
import { SETTINGS_DEFAULTS, type SettingsKey } from './defaults'
import type { TableName, TableRow } from './schema'
import { dexieAdapter } from './storage/dexie'
import type { StorageAdapter } from './storage/types'
import { t } from '@/i18n'

export const storage: StorageAdapter = dexieAdapter

type Snapshot<T> = { rows: T[]; byId: Map<string, T>; loaded: boolean; error?: unknown }

class TableCache<T extends TableName> {
  snap: Snapshot<TableRow<T>> = { rows: [], byId: new Map(), loaded: false }
  listeners = new Set<() => void>()
  started = false
  readyPromise: Promise<void>
  private resolveReady!: () => void
  constructor(public table: T) {
    this.readyPromise = new Promise((r) => (this.resolveReady = r))
  }
  start() {
    if (this.started) return
    this.started = true
    storage.observe(
      this.table,
      (rows) => {
        this.snap = { rows, byId: new Map(rows.map((r) => [(r as any).id, r])), loaded: true }
        this.resolveReady()
        this.listeners.forEach((l) => l())
      },
      (error) => {
        this.snap = { ...this.snap, loaded: true, error }
        this.resolveReady()
        this.listeners.forEach((l) => l())
      },
    )
  }
  subscribe = (l: () => void) => {
    this.start()
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }
  get = () => this.snap
}

const caches = new Map<TableName, TableCache<any>>()
function cache<T extends TableName>(table: T): TableCache<T> {
  let c = caches.get(table)
  if (!c) {
    c = new TableCache(table)
    caches.set(table, c)
  }
  return c
}

export function useTableSnapshot<T extends TableName>(table: T): Snapshot<TableRow<T>> {
  const c = cache(table)
  return useSyncExternalStore(c.subscribe, c.get, c.get)
}

/** All rows of a table (empty array while loading). */
export function useTable<T extends TableName>(table: T): TableRow<T>[] {
  return useTableSnapshot(table).rows
}

/** One row: undefined = still loading, null = not found. */
export function useRow<T extends TableName>(table: T, id: string | undefined | null): TableRow<T> | null | undefined {
  const snap = useTableSnapshot(table)
  if (!id) return null
  if (!snap.loaded) return undefined
  return snap.byId.get(id) ?? null
}

export function useLoaded(...tables: TableName[]) {
  // Hooks are called unconditionally in fixed order (tables list is static per call site).
  let ok = true
  for (const tt of tables) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    if (!useTableSnapshot(tt).loaded) ok = false
  }
  return ok
}

export async function ready(table: TableName) {
  const c = cache(table)
  c.start()
  await c.readyPromise
}

/* ───────────────────── Writes ───────────────────── */

type NewRow<T extends TableName> = Omit<TableRow<T>, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: string }

export const repo = {
  async create<T extends TableName>(table: T, data: NewRow<T>): Promise<TableRow<T>> {
    const now = nowIso()
    const row = { ...data, id: data.id ?? uid(table.slice(0, 3)), createdAt: data.createdAt ?? now, updatedAt: now } as unknown as TableRow<T>
    await storage.put(table, row)
    return row
  },
  async put<T extends TableName>(table: T, row: TableRow<T>) {
    const next = { ...row, updatedAt: nowIso() } as TableRow<T>
    await storage.put(table, next)
    return next
  },
  async update<T extends TableName>(table: T, id: string, patch: Partial<TableRow<T>> | ((row: TableRow<T>) => Partial<TableRow<T>>)) {
    const current = await storage.get(table, id)
    if (!current) throw new Error(t('Record not found ({table}/{id})', { table, id }))
    const p = typeof patch === 'function' ? patch(current) : patch
    const next = { ...current, ...p, id, updatedAt: nowIso() } as TableRow<T>
    await storage.put(table, next)
    return next
  },
  async remove(table: TableName, id: string) {
    await storage.delete(table, id)
  },
  async bulkPut<T extends TableName>(table: T, rows: TableRow<T>[]) {
    await storage.bulkPut(table, rows)
  },
  async bulkRemove(table: TableName, ids: string[]) {
    await storage.bulkDelete(table, ids)
  },
  get: storage.get.bind(storage),
  all: storage.getAll.bind(storage),
}

/* ───────────────────── Settings singletons ───────────────────── */

type SettingsOf<K extends SettingsKey> = (typeof SETTINGS_DEFAULTS)[K]

export function useSettings<K extends SettingsKey>(key: K): SettingsOf<K> {
  const snap = useTableSnapshot('settings')
  const row = snap.byId.get(key) as Partial<SettingsOf<K>> | undefined
  // Memoised so consumers can safely use the result as an effect dependency.
  return useMemo(() => ({ ...SETTINGS_DEFAULTS[key], ...(row ?? {}) }) as SettingsOf<K>, [key, row])
}

export async function getSettings<K extends SettingsKey>(key: K): Promise<SettingsOf<K>> {
  const row = (await storage.get('settings', key)) as Partial<SettingsOf<K>> | undefined
  return { ...SETTINGS_DEFAULTS[key], ...(row ?? {}) } as SettingsOf<K>
}

export async function saveSettings<K extends SettingsKey>(key: K, patch: Partial<SettingsOf<K>>) {
  const current = await getSettings(key)
  const next = { ...current, ...patch, id: key, updatedAt: nowIso() }
  await storage.put('settings', next as any)
  return next as SettingsOf<K>
}
