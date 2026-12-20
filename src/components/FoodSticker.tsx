import type { FoodStamp } from '../db/schema'
import { stickerPosterPalette, usePosterUrl } from '../lib/posterize'
import { shapeOf, tiltFor } from '../lib/countryColors'

/** Long dish names get a smaller font so they still fit in two lines. */
const dishSize = (dish: string) => (dish.length <= 9 ? 22 : dish.length <= 14 ? 18 : dish.length <= 22 ? 15 : 13)

/**
 * A die-cut food sticker like the V4 day page: oval, circle, tag or arch filled with the
 * country color, with the dish name, the local name and the stars.
 * The poster made from the photo sits in a small round badge on the edge.
 */
export function FoodSticker({ stamp, color, onOpen, size = 'md' }: { stamp: FoodStamp; color: string; onOpen: () => void; size?: 'sm' | 'md' }) {
  // Your k-means color for this dish (stamp.stampColor) wins; otherwise the country color.
  const fill = stamp.stampColor ?? color
  const url = usePosterUrl(stamp.photoId, stickerPosterPalette(fill), 'thumb', 128)
  const shape = shapeOf(stamp)
  const stars = stamp.rating ? '★'.repeat(stamp.rating) : ''
  return (
    <button
      type="button"
      className={`sticker sticker-${shape} sticker-${size}`}
      style={{ ['--sticker' as string]: fill, ['--tilt' as string]: `${tiltFor(stamp.id, 6)}deg` }}
      onClick={onOpen}
      aria-label={`Food stamp: ${stamp.dish}${stamp.localName ? `, ${stamp.localName}` : ''}${stamp.rating ? `, ${stamp.rating} stars` : ''}`}
    >
      <span className="sticker-shape" aria-hidden="true">
        <span className="sticker-dish" style={{ fontSize: dishSize(stamp.dish) }}>{stamp.dish}</span>
        {stamp.localName && <span className="sticker-sub">{stamp.localName}</span>}
        {stars && <span className="sticker-stars">{stars}</span>}
      </span>
      {url && (
        <span className="sticker-badge" aria-hidden="true">
          <img src={url} alt="" />
        </span>
      )}
    </button>
  )
}
