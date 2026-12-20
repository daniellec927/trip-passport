import type { Trip } from '../db/schema'
import { useLineArt } from '../lib/lineArt'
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

/** Small seeded random numbers, so each trip always gets the same scene. */
function seeded(id: string) {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h >>>= 0) % 10000) / 10000
  }
}

/** Sun, mountain ridge and wave line, slightly different for every trip. */
function sceneFor(id: string) {
  const r = seeded(id)
  const pts: string[] = [`0 ${56 + r() * 12}`]
  let x = 0
  while (x < 150) {
    x = Math.min(150, x + 22 + r() * 18)
    pts.push(`${x.toFixed(0)} ${(30 + r() * 26).toFixed(0)}`)
  }
  const hills = `M${pts.join(' L')} V90 H0 Z`
  const y = 70 + r() * 6
  const a = 4 + r() * 4
  const waves = `M0 ${y} Q20 ${y - a} 40 ${y} T80 ${y} T120 ${y} T160 ${y} V90 H0 Z`
  return { hills, waves, sunX: 22 + r() * 106, sunY: 18 + r() * 14 }
}

/** A trip as a perforated postage stamp: title, lines-and-circles picture drawn from the cover photo, ink band with the dates. */
export function TripStamp({ trip, color, onOpen }: { trip: Trip; color: PaletteColor; onOpen: () => void }) {
  const fallback = sceneFor(trip.id)
  // With a cover photo, the ridge, ground and sun come from the photo; otherwise a scene seeded by the trip.
  const art = useLineArt(trip.photosRemovedAt ? undefined : trip.coverPhotoId)
  const scene = art
    ? { hills: art.ridge, waves: art.ground, sunX: art.sun?.x ?? fallback.sunX, sunY: art.sun?.y ?? fallback.sunY, sunR: art.sun?.r ?? 14 }
    : { ...fallback, sunR: 14 }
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
          <svg viewBox="0 0 150 90" preserveAspectRatio="xMidYMax slice">
            <circle cx={scene.sunX} cy={scene.sunY} r={scene.sunR} fill="var(--sun-c)" />
            <path d={scene.hills} fill="var(--ink-c)" opacity="0.45" />
            <path d={scene.waves} fill="var(--ink-c)" />
          </svg>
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
