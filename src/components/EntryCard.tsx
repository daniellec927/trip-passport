import type { LogEntry } from '../db/schema'
import { usePhotoUrl } from '../lib/photos'

/** Scrapbook entry: a taped-on photo with a handwritten caption. */
export function EntryCard({ entry, tilt, onOpen }: { entry: LogEntry; tilt: number; onOpen: () => void }) {
  const url = usePhotoUrl(entry.photoIds[0], 'full')
  const hasPhoto = entry.photoIds.length > 0
  return (
    <button type="button" className="entry-card" style={{ ['--tilt' as string]: `${tilt}deg` }} onClick={onOpen}>
      <span className="tape" aria-hidden="true" />
      {hasPhoto &&
        (url ? <img src={url} alt="" /> : <span className="entry-photo-missing">Photo archived</span>)}
      <span className="entry-text">
        {entry.placeName && <strong>{entry.placeName}</strong>}
        <span className="entry-city">{entry.city}</span>
        {entry.note && <span className="entry-note">{entry.note}</span>}
      </span>
    </button>
  )
}
