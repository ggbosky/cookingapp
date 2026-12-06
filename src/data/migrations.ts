/**
 * Data schema versioning.
 * - DATA_SCHEMA_VERSION is stored with every backup and in the local DB meta.
 * - To evolve the model, bump the version and add a migration step that
 *   transforms the table dump from version N-1 to N. Steps run in order on
 *   import and on app start for the local database.
 */
import { DATA_SCHEMA_VERSION, TABLE_NAMES, type TableName } from './schema'
import { t } from '@/i18n'

export type TableDump = Partial<Record<TableName, unknown[]>>
type Migration = (data: TableDump) => TableDump

export const MIGRATIONS: Record<number, Migration> = {
  // Example for the future:
  // 2: (d) => ({ ...d, recipes: (d.recipes ?? []).map((r: any) => ({ ...r, newField: r.newField ?? [] })) }),
}

export function migrate(data: TableDump, fromVersion: number): { data: TableDump; applied: number[] } {
  if (fromVersion > DATA_SCHEMA_VERSION) {
    throw new Error(t('This backup was made with a newer version of Cookflow Studio (data v{from}; this app supports up to v{max}). Update the app first.', { from: fromVersion, max: DATA_SCHEMA_VERSION }))
  }
  let out = data
  const applied: number[] = []
  for (let v = fromVersion + 1; v <= DATA_SCHEMA_VERSION; v++) {
    const m = MIGRATIONS[v]
    if (m) {
      out = m(out)
      applied.push(v)
    }
  }
  return { data: out, applied }
}

export function emptyDump(): TableDump {
  return Object.fromEntries(TABLE_NAMES.map((tt) => [tt, []])) as TableDump
}
