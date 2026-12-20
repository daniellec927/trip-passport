import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { exportAll, formatBytes, importBackup, saveFile } from '../lib/backup'
import { describeLastBackup, markBackedUp, useBackupStatus } from '../lib/backupStatus'

type Status = { kind: 'idle' } | { kind: 'busy'; text: string } | { kind: 'ok'; text: string } | { kind: 'error'; text: string }

function useStorage() {
  // Re-runs whenever a photo or record changes.
  const counts = useLiveQuery(async () => {
    let photoBytes = 0
    await db.photos.each((p) => (photoBytes += p.blob.size + p.thumb.size))
    const [trips, stamps, entries, photos] = await Promise.all([
      db.trips.count(),
      db.foodStamps.count(),
      db.entries.count(),
      db.photos.count(),
    ])
    return { trips, stamps, entries, photos, photoBytes }
  })
  const [estimate, setEstimate] = useState<StorageEstimate>()
  useEffect(() => {
    navigator.storage?.estimate?.().then(setEstimate).catch(() => {})
  }, [counts])
  return { counts, estimate }
}

export function SettingsTab() {
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const fileRef = useRef<HTMLInputElement>(null)
  const { counts, estimate } = useStorage()
  const backup = useBackupStatus()

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null))
  }, [])

  const busy = status.kind === 'busy'

  const onExport = async () => {
    setStatus({ kind: 'busy', text: 'Packing your backup…' })
    try {
      const { blob, filename } = await exportAll()
      const saved = await saveFile(blob, filename)
      if (saved) await markBackedUp()
      setStatus(saved ? { kind: 'ok', text: `Backup ready: ${filename} (${formatBytes(blob.size)})` } : { kind: 'idle' })
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : 'Export failed.' })
    }
  }

  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setStatus({ kind: 'busy', text: 'Reading backup…' })
    try {
      const r = await importBackup(file)
      const a = r.added
      const parts = [
        a.trips && `${a.trips} trip${a.trips > 1 ? 's' : ''}`,
        a.foodStamps && `${a.foodStamps} stamp${a.foodStamps > 1 ? 's' : ''}`,
        a.entries && `${a.entries} log${a.entries > 1 ? 's' : ''}`,
        a.stickers && `${a.stickers} sticker${a.stickers > 1 ? 's' : ''}`,
        a.photos && `${a.photos} photo${a.photos > 1 ? 's' : ''}`,
      ].filter(Boolean)
      const added = parts.length ? `Added ${parts.join(', ')}.` : 'Nothing new to add.'
      const skipped = r.skipped ? ` Skipped ${r.skipped} already saved.` : ''
      setStatus({ kind: 'ok', text: added + skipped })
    } catch (err) {
      setStatus({ kind: 'error', text: err instanceof Error ? err.message : 'Import failed.' })
    }
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <h1>Settings</h1>
      </header>

      <div className="stack">
        <Card>
          <h2 className="card-title">Storage</h2>
          {estimate?.usage !== undefined ? (
            <p className="big-number">{formatBytes(estimate.usage)}</p>
          ) : (
            counts && <p className="big-number">{formatBytes(counts.photoBytes)}</p>
          )}
          <p className="muted tight">
            {estimate?.usage !== undefined ? 'used by Trip Passport on this phone' : 'of photos on this phone'}
          </p>
          {counts && (
            <dl className="stats">
              <div><dt>Photos</dt><dd>{counts.photos} · {formatBytes(counts.photoBytes)}</dd></div>
              <div><dt>Trips</dt><dd>{counts.trips}</dd></div>
              <div><dt>Food stamps</dt><dd>{counts.stamps}</dd></div>
            </dl>
          )}
        </Card>

        <Card>
          <h2 className="card-title">Backup</h2>
          <p className="muted tight">
            One zip file with every trip, stamp and photo. Save it to Files or iCloud Drive.
          </p>
          {backup && (
            <p className="last-backup">
              <span className="muted">Last backup</span>
              <strong>{describeLastBackup(backup)}</strong>
            </p>
          )}
          {backup?.overdue && (
            <p className="backup-reminder" role="status">
              {backup.lastAt
                ? `It's been ${backup.daysAgo} days since your last backup. Export one now so nothing is lost if something happens to this phone.`
                : "You haven't exported a backup yet. Export one so nothing is lost if something happens to this phone."}
            </p>
          )}
          <div className="btn-col">
            <Button className="wide" onClick={onExport} disabled={busy}>Export backup</Button>
            <Button className="wide" variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
              Import backup
            </Button>
          </div>
          <p className="muted small">Importing adds what's missing and keeps everything already saved.</p>
          <input ref={fileRef} type="file" accept=".zip,application/zip" hidden onChange={onImport} />
          {status.kind !== 'idle' && (
            <p className={status.kind === 'error' ? 'error' : 'status'} role="status">{status.text}</p>
          )}
        </Card>

        <Card>
          <h2 className="card-title">Your data</h2>
          <p className="muted tight">Everything is saved only on this phone. There's no account and nothing is uploaded.</p>
          {persisted !== null && (
            <p className="muted tight">Protected storage: {persisted ? 'on' : 'off (add the app to your home screen)'}</p>
          )}
          <p className="muted tight small">App version: {__APP_BUILD__}</p>
        </Card>
      </div>
    </main>
  )
}
