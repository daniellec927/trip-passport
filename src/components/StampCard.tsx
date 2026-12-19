import type { FoodStamp } from '../db/schema'
import { usePhotoUrl } from '../lib/photos'
import { formatDate } from '../lib/dates'
import { StarsReadOnly } from './StarRating'

/** A postage-stamp tile. Its color comes from stampColor (your k-means later), else stamp red. */
export function StampCard({ stamp, onOpen }: { stamp: FoodStamp; onOpen: () => void }) {
  const url = usePhotoUrl(stamp.photoId, 'thumb')
  return (
    <button type="button" className="stamp" style={{ ['--stamp' as string]: stamp.stampColor ?? 'var(--stamp-red)' }} onClick={onOpen}>
      <span className="stamp-inner">
        {url ? <img src={url} alt="" /> : <span className="stamp-noimg" aria-hidden="true">{stamp.dish.slice(0, 1)}</span>}
        <span className="stamp-text">
          <strong>{stamp.dish}</strong>
          {stamp.localName && <span className="stamp-local">{stamp.localName}</span>}
          <span className="stamp-meta">
            <StarsReadOnly value={stamp.rating} />
            <span>{formatDate(stamp.date)}</span>
          </span>
        </span>
      </span>
    </button>
  )
}
