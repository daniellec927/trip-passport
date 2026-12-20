import type { FoodStamp } from '../db/schema'
import { usePhotoUrl } from '../lib/photos'

/** A round passport-style stamp: dish photo in a double ring, name underneath. */
export function RoundStamp({ stamp, tilt, onOpen }: { stamp: FoodStamp; tilt: number; onOpen: () => void }) {
  const url = usePhotoUrl(stamp.photoId, 'thumb')
  return (
    <button
      type="button"
      className="round-stamp"
      style={{ ['--stamp' as string]: stamp.stampColor ?? 'var(--stamp-red)', ['--tilt' as string]: `${tilt}deg` }}
      onClick={onOpen}
      aria-label={`${stamp.dish}${stamp.localName ? `, ${stamp.localName}` : ''}`}
    >
      <span className="round-stamp-ring" aria-hidden="true">
        {url ? <img src={url} alt="" /> : <span className="round-stamp-letter">{stamp.dish.slice(0, 1)}</span>}
      </span>
      <span className="round-stamp-name">{stamp.dish}</span>
      {stamp.localName && <span className="round-stamp-local">{stamp.localName}</span>}
    </button>
  )
}
