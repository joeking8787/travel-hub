import Dexie, { type DBCore } from 'dexie'
import { db } from '../db'

const SYNCED_TABLES = new Set(['trips', 'parts', 'days', 'stays', 'cards', 'researchNotes', 'attachments'])
const ignored = new WeakSet<object>()

/** Call first thing in a transaction whose writes should not be sent to Drive. */
export function notAnEdit() {
  ignored.add(Dexie.currentTransaction!.idbtrans)
}

/** Calls back on every write to a trip, just before it happens. Call it before the database is first used. */
export function watchEdits(onEdit: () => void) {
  db.use({
    stack: 'dbcore',
    name: 'drive-sync',
    create: (core: DBCore) => ({
      ...core,
      table(name) {
        const table = core.table(name)
        if (!SYNCED_TABLES.has(name)) return table
        return {
          ...table,
          mutate(request) {
            if (!ignored.has(request.trans)) onEdit()
            return table.mutate(request)
          },
        }
      },
    }),
  })
}
