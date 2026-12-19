import { useEffect, useState } from 'react'
import type { Trip } from '../db/schema'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { ConfirmButton } from '../components/ConfirmButton'
import { exportTrip, formatBytes, removeTripPhotos, saveFile, tripPhotoStats } from '../lib/backup'

type Step = 'start' | 'exporting' | 'exported' | 'removed'

/** Step 1: export this trip as a zip. Step 2: offer to free the phone by deleting its photos (text stays). */
export function ArchiveSheet({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const [step, setStep] = useState<Step>('start')
  const [stats, setStats] = useState<{ count: number; bytes: number }>()
  const [filename, setFilename] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    tripPhotoStats(trip.id).then(setStats)
  }, [trip.id, step])

  const doExport = async () => {
    setError('')
    setStep('exporting')
    try {
      const { blob, filename } = await exportTrip(trip.id)
      const saved = await saveFile(blob, filename)
      setFilename(`${filename} (${formatBytes(blob.size)})`)
      setStep(saved ? 'exported' : 'start')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.')
      setStep('start')
    }
  }

  return (
    <Sheet title="Archive trip" onClose={onClose}>
      <div className="form">
        <h2 className="card-title">{trip.title}</h2>

        {(step === 'start' || step === 'exporting') && (
          <>
            <p>First, save this trip as a zip file. It has every stamp, note and photo from the trip.</p>
            {trip.photosRemovedAt && (
              <p className="muted">This trip's photos were already removed, so the zip will only have text.</p>
            )}
            <Button className="wide" onClick={doExport} disabled={step === 'exporting'}>
              {step === 'exporting' ? 'Packing…' : 'Export this trip'}
            </Button>
          </>
        )}

        {step === 'exported' && (
          <>
            <p className="status">Saved {filename}.</p>
            {stats && stats.count > 0 ? (
              <>
                <p>
                  You can now free up <strong>{formatBytes(stats.bytes)}</strong> by deleting this trip's{' '}
                  {stats.count} photo{stats.count > 1 ? 's' : ''} from the phone. All the text stays. Importing the
                  zip later brings the photos back.
                </p>
                <p className="muted small">Only do this once you've checked the zip is saved somewhere safe, like Files or iCloud Drive.</p>
                <ConfirmButton
                  label="Delete photos, keep text"
                  confirmLabel="Tap again to delete photos"
                  onConfirm={async () => {
                    await removeTripPhotos(trip.id)
                    setStep('removed')
                  }}
                />
                <Button className="wide" variant="secondary" onClick={onClose}>Keep photos</Button>
              </>
            ) : (
              <Button className="wide" onClick={onClose}>Done</Button>
            )}
          </>
        )}

        {step === 'removed' && (
          <>
            <p className="status">Photos removed. The trip's stamps and notes are still here.</p>
            <Button className="wide" onClick={onClose}>Done</Button>
          </>
        )}

        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </Sheet>
  )
}
