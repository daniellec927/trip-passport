import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { setSetting } from '../db/repo'

export const LAST_BACKUP_KEY = 'lastBackupAt'
const REMIND_AFTER_DAYS = 3
const DAY = 86_400_000

export const markBackedUp = () => setSetting(LAST_BACKUP_KEY, Date.now())

export interface BackupStatus {
  lastAt?: number
  daysAgo?: number
  /** True when there's something to lose and the last backup is missing or over 3 days old. */
  overdue: boolean
}

export function useBackupStatus(): BackupStatus | undefined {
  return useLiveQuery(async () => {
    const [row, items] = await Promise.all([db.settings.get(LAST_BACKUP_KEY), db.trips.count()])
    const lastAt = typeof row?.value === 'number' ? row.value : undefined
    const daysAgo = lastAt ? Math.floor((Date.now() - lastAt) / DAY) : undefined
    const overdue = items > 0 && (lastAt === undefined || Date.now() - lastAt > REMIND_AFTER_DAYS * DAY)
    return { lastAt, daysAgo, overdue }
  })
}

export function describeLastBackup(s: BackupStatus): string {
  if (!s.lastAt) return 'No backup yet'
  const when = new Date(s.lastAt).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  const ago = s.daysAgo === 0 ? 'today' : s.daysAgo === 1 ? 'yesterday' : `${s.daysAgo} days ago`
  return `${when} (${ago})`
}
