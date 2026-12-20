import type { Trip } from '../db/schema'
import { tripPosterPalette, usePosterUrl } from '../lib/posterize'
import { tiltFor, type PaletteColor } from '../lib/countryColors'

function stampDates(t: Trip) {
  const fmt = (iso: string, withMonth: boolean) => {
    const d = new Date(iso + 'T00:00')
    return withMonth ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase() : String(d.getDate())
  }
  if (!t.endDate || t.endDate === t.startDate) return fmt(t.startDate, true)
  const sameMonth = t.startDate.slice(0, 7) === t.endDate.slice(0, 7)
  return `${fmt(t.startDate, true)}–${fmt(t.endDate, !sameMonth)}`
}

function days(t: Trip) {
  if (!t.endDate) return ''
  const n = Math.round((Date.parse(t.endDate) - Date.parse(t.startDate)) / 86_400_000) + 1
  return n > 0 ? `${n}d` : ''
}

/** A trip as a perforated postage stamp: title, screen-print poster drawn from the cover photo, ink band with the dates. */
export function TripStamp({ trip, color, onOpen }: { trip: Trip; color: PaletteColor; onOpen: () => void }) {
  const url = usePosterUrl(trip.coverPhotoId, tripPosterPalette(color.page, color.corner), 'full', 160)
  return (
    <button
      type="button"
      className="trip-stamp perf"
      style={{ ['--ink-c' as string]: color.page, ['--sun-c' as string]: color.corner, ['--tilt' as string]: `${tiltFor(trip.id, 1)}deg` }}
      onClick={onOpen}
    >
      <span className="trip-stamp-inner">
        <span className="trip-stamp-title">{trip.title}</span>
        <span className="trip-stamp-art" aria-hidden="true">
          {url ? (
            <img className="poster" src={url} alt="" />
          ) : (
            <svg viewBox="0 0 150 90" preserveAspectRatio="xMidYMax slice">
              <circle cx="112" cy="28" r="14" fill="var(--sun-c)" />
              <path d="M0 62 L30 42 L60 54 L95 32 L130 50 L150 44 V90 H0 Z" fill="var(--ink-c)" opacity="0.45" />
              <path d="M0 74 Q20 68 40 74 T80 74 T120 74 T150 74 V90 H0 Z" fill="var(--ink-c)" />
            </svg>
          )}
        </span>
        <span className="trip-stamp-band">
          <span>{stampDates(trip)}</span>
          <strong>{days(trip)}</strong>
        </span>
      </span>
      {trip.photosRemovedAt && <span className="trip-stamp-flag">archived</span>}
      {!!trip.themeSongs?.length && (
        <span className="vinyl-badge" title="Has a theme song">
          <span className="vinyl-badge-label" />
          <span className="sr-only">
            , {trip.themeSongs.length} theme song{trip.themeSongs.length > 1 ? 's' : ''}
          </span>
        </span>
      )}
    </button>
  )
}
