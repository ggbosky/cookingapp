import Dexie, { liveQuery, type Table } from 'dexie'
import type { TableName, TableRow } from '../schema'
import type { StorageAdapter } from './types'

export const DB_NAME = 'cookflow-studio'

class CookflowDB extends Dexie {
  meta!: Table<{ key: string; value: unknown }, string>
  blobs!: Table<{ id: string; blob: Blob }, string>
  constructor() {
    super(DB_NAME)
    this.version(1).stores({
      meta: 'key',
      blobs: 'id',
      settings: 'id',
      recipes: 'id, updatedAt',
      collections: 'id',
      prices: 'id, name',
      reels: 'id, recipeId, status',
      shots: 'id, reelId',
      hooks: 'id, recipeId, reelId',
      media: 'id, reelId, recipeId, category',
      plans: 'id',
      events: 'id, date',
      inspiration: 'id',
      moodboards: 'id',
      performance: 'id, reelId',
      growth: 'id, date',
      goals: 'id',
      experiments: 'id',
      collaborations: 'id',
      shopping: 'id',
      inventory: 'id',
      kitchen: 'id',
      conversations: 'id, updatedAt',
      insights: 'id',
    })
  }
}

export const dexie = new CookflowDB()

function t(table: TableName): Table<any, string> {
  return dexie.table(table)
}

export const dexieAdapter: StorageAdapter = {
  kind: 'indexeddb',
  async getAll(table) {
    return (await t(table).toArray()) as any
  },
  async get(table, id) {
    return (await t(table).get(id)) as any
  },
  async put(table, row) {
    await t(table).put(row)
  },
  async bulkPut(table, rows) {
    await t(table).bulkPut(rows as any[])
  },
  async delete(table, id) {
    await t(table).delete(id)
  },
  async bulkDelete(table, ids) {
    await t(table).bulkDelete(ids)
  },
  async clear(table) {
    await t(table).clear()
  },
  observe<T extends TableName>(table: T, cb: (rows: TableRow<T>[]) => void, onError?: (e: unknown) => void) {
    const sub = liveQuery(() => t(table).toArray()).subscribe({
      next: (rows) => cb(rows as TableRow<T>[]),
      error: (e) => onError?.(e),
    })
    return () => sub.unsubscribe()
  },
  async getMeta(key) {
    return (await dexie.meta.get(key))?.value as any
  },
  async setMeta(key, value) {
    await dexie.meta.put({ key, value })
  },
  async transaction(fn) {
    return dexie.transaction('rw', dexie.tables, fn)
  },
}
