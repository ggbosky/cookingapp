import type { StorageRef, TableName, TableRow } from '../schema'

export type Unsubscribe = () => void

/**
 * Persistence abstraction. The web build uses IndexedDB (Dexie); a future
 * desktop build (Electron/Tauri) can provide a filesystem/SQLite implementation
 * with the same contract without touching UI code.
 */
export interface StorageAdapter {
  readonly kind: string
  getAll<T extends TableName>(table: T): Promise<TableRow<T>[]>
  get<T extends TableName>(table: T, id: string): Promise<TableRow<T> | undefined>
  put<T extends TableName>(table: T, row: TableRow<T>): Promise<void>
  bulkPut<T extends TableName>(table: T, rows: TableRow<T>[]): Promise<void>
  delete(table: TableName, id: string): Promise<void>
  bulkDelete(table: TableName, ids: string[]): Promise<void>
  clear(table: TableName): Promise<void>
  observe<T extends TableName>(table: T, cb: (rows: TableRow<T>[]) => void, onError?: (e: unknown) => void): Unsubscribe
  getMeta<V = unknown>(key: string): Promise<V | undefined>
  setMeta(key: string, value: unknown): Promise<void>
  transaction<R>(fn: () => Promise<R>): Promise<R>
}

/**
 * Binary storage for photos and videos. Large files never go into the
 * structured database — only a StorageRef pointing at them.
 *  - 'opfs'     Origin Private File System (preferred in browsers)
 *  - 'idb'      IndexedDB blob fallback
 *  - 'url'      bundled static file (demo assets)
 *  - 'external' reserved for desktop builds: absolute path on disk, not copied
 */
export interface FileStore {
  readonly backend: 'opfs' | 'idb'
  put(id: string, blob: Blob): Promise<StorageRef>
  get(ref: StorageRef): Promise<Blob | undefined>
  delete(ref: StorageRef): Promise<void>
  estimate(): Promise<{ usage?: number; quota?: number; persisted?: boolean }>
}
