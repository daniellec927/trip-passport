import type { FoodStamp } from '../db/schema'
import { stickerPosterPalette, usePosterUrl } from '../lib/posterize'
import { shapeOf, tiltFor } from '../lib/countryColors'

const SUB = (s: FoodStamp) =>
  new Date(s.date + 'T00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase()

/**
 * A die-cut food sticker: oval, circle, tag or arch, in the country's color,
 * with the dish photo inside. Without a photo the dish name fills it, like the mockup.
 */
export function FoodSticker({ stamp, color, onOpen, size = 'md' }: { stamp: FoodStamp; color: string; onOpen: () => void; size?: 'sm' | 'md' }) {
  const url = usePosterUrl(stamp.photoId, stickerPosterPalette(color), 'thumb', 128)
  const shape = shapeOf(stamp)
  return (
    <button
      type="button"
      className={`sticker sticker-${shape} sticker-${size}`}
      style={{ ['--sticker' as string]: color, ['--tilt' as string]: `${tiltFor(stamp.id, 4)}deg` }}
      onClick={onOpen}
      aria-label={`${stamp.dish}${stamp.localName ? `, ${stamp.localName}` : ''}${stamp.rating ? `, ${stamp.rating} stars` : ''}`}
    >
      <span className="sticker-shape" aria-hidden="true">
        {url ? (
          <img className="poster" src={url} alt="" />
        ) : (
          <span className="sticker-text">
            <span className="sticker-dish">{stamp.dish}</span>
            <span className="sticker-sub">{SUB(stamp)}</span>
          </span>
        )}
      </span>
      {url && (
        <span className="sticker-label" aria-hidden="true">
          <span className="sticker-dish">{stamp.dish}</span>
          {stamp.localName && <span className="sticker-local">{stamp.localName}</span>}
        </span>
      )}
    </button>
  )
}
