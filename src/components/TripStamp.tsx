import type { Trip } from '../db/schema'
import { LANDMARKS, landPath, landmarkFor, type LandmarkKey } from '../lib/landmarks'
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

/** The landmark drawing for a stamp (also used as a small preview in the trip form). */
export function LandmarkArt({ mark }: { mark: LandmarkKey }) {
  const l = LANDMARKS[mark]
  return (
    <svg viewBox="0 0 150 90" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="112" cy="26" r="14" fill="var(--sun-c)" />
      <path d={landPath(l.land)} fill="var(--ground-c)" />
      <path d={l.d} fill="var(--ink-c)" fillRule="evenodd" transform={l.dx ? `translate(${l.dx} 0)` : undefined} />
    </svg>
  )
}

/** A trip as a perforated postage stamp: title, simple landmark drawing for the trip's city, ink band with the dates. */
export function TripStamp({ trip, color, onOpen }: { trip: Trip; color: PaletteColor; onOpen: () => void }) {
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
          <LandmarkArt mark={landmarkFor(trip)} />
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
