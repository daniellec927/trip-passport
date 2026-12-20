import type { PageSticker } from '../db/schema'
import { LandmarkArt } from './TripStamp'
import { cityLandmark, landmarkFor } from '../lib/landmarks'
import type { PaletteColor } from '../lib/countryColors'
import { usePhotoUrl } from '../lib/photos'

type Of<K extends PageSticker['kind']> = Extract<PageSticker, { kind: K }>

const fmtDate = (iso?: string) =>
  iso ? new Date(iso + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase() : ''

const HEAD: Record<Of<'ticket'>['mode'], string> = { train: 'TRAIN TICKET', bus: 'BUS TICKET', flight: 'BOARDING PASS', admission: 'ADMISSION' }
const ARROW: Record<Of<'ticket'>['mode'], string> = { train: '→', bus: '→', flight: '✈', admission: '' }

/** A train, bus or flight ticket stub, or an admission ticket with an "ADMIT ONE" stub. */
export function TicketSticker({ s, color, onOpen }: { s: Of<'ticket'>; color: PaletteColor; onOpen: () => void }) {
  const admission = s.mode === 'admission'
  const seat = s.seat && (s.mode === 'flight' ? `SEAT ${s.seat}` : s.mode === 'bus' ? `SEAT ${s.seat}` : s.seat)
  const meta = [fmtDate(s.ticketDate), s.time, !admission && seat].filter(Boolean).join(' · ')
  const label = admission ? `Admission ticket, ${s.to}` : `${s.mode} ticket, ${s.from} to ${s.to}`
  if (admission)
    return (
      <button type="button" className="ticket ticket-admission" style={{ ['--ink-c' as string]: color.page, ['--sun-c' as string]: color.corner }} onClick={onOpen} aria-label={label}>
        <span className="admit-main">
          <span className="ticket-head">{HEAD.admission}</span>
          <span className="ticket-body">
            <span className="ticket-route admit-place">{s.to}</span>
            {meta && <span className="ticket-meta">{meta}</span>}
            {s.seat && <span className="ticket-meta">{s.seat}</span>}
          </span>
        </span>
        <span className="admit-stub" aria-hidden="true"><span>ADMIT ONE</span></span>
      </button>
    )
  return (
    <button type="button" className={`ticket ticket-${s.mode}`} style={{ ['--ink-c' as string]: color.page }} onClick={onOpen} aria-label={label}>
      <span className="ticket-head">{HEAD[s.mode]}</span>
      <span className="ticket-body">
        <span className="ticket-route">
          {s.from.toUpperCase()} {ARROW[s.mode]} {s.to.toUpperCase()}
        </span>
        {meta && <span className="ticket-meta">{meta}</span>}
      </span>
      <span className="ticket-barcode" aria-hidden="true" />
    </button>
  )
}

export const TAPES = [
  { name: 'Brick', c: 'rgba(201, 84, 47, 0.5)' },
  { name: 'Sage', c: 'rgba(157, 179, 162, 0.7)' },
  { name: 'Mustard', c: 'rgba(233, 196, 106, 0.7)' },
  { name: 'Rose', c: 'rgba(168, 80, 90, 0.45)' },
  { name: 'Harbor', c: 'rgba(31, 78, 102, 0.4)' },
  { name: 'Pink', c: 'rgba(242, 167, 187, 0.65)' },
  { name: 'Lilac', c: 'rgba(176, 150, 214, 0.6)' },
  { name: 'Sky', c: 'rgba(140, 190, 225, 0.6)' },
]

/** The tape a photo sticker gets when you leave it on Auto: steady per sticker. */
export function autoTape(id: string) {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0
  return { color: TAPES[Math.abs(h) % 6].c, tilt: (Math.abs(h >> 3) % 14) - 7 }
}

/** A photo in its own shape, no frame: a scan, a map, or a saved iPhone sticker. Colored tape on top. */
export function PhotoSticker({ s, onOpen }: { s: Of<'photo'>; onOpen: () => void }) {
  const url = usePhotoUrl(s.photoId, 'full')
  const auto = autoTape(s.id)
  const tape = s.tapeColor ?? auto.color
  return (
    <button type="button" className="photo-sticker" onClick={onOpen} aria-label="Photo sticker">
      {s.tape && <span className="washi" style={{ background: tape, ['--washi-tilt' as string]: `${auto.tilt}deg` }} aria-hidden="true" />}
      {url ? <img src={url} alt="" /> : <span className="entry-photo-missing">Photo archived</span>}
    </button>
  )
}

/** A small perforated city stamp with the city's landmark. */
export function CityStampSticker({ s, color, onOpen }: { s: Of<'cityStamp'>; color: PaletteColor; onOpen: () => void }) {
  const mark = cityLandmark(s.city) ?? landmarkFor({ id: s.city, cities: [], landmark: undefined })
  return (
    <button type="button" className="city-stamp perf" style={{ ['--ink-c' as string]: color.page, ['--sun-c' as string]: color.corner }} onClick={onOpen} aria-label={`City stamp, ${s.city}`}>
      <span className="city-stamp-inner">
        <span className="city-stamp-name">{s.city}</span>
        <span className="city-stamp-art"><LandmarkArt mark={mark} /></span>
        <span className="city-stamp-band">{s.country}</span>
      </span>
    </button>
  )
}

/** A handwritten note on lined paper with a strip of tape. */
export function HandNote({ s, onOpen }: { s: Of<'note'>; onOpen: () => void }) {
  return (
    <button type="button" className="hand-note" onClick={onOpen}>
      <span className="tape small" aria-hidden="true" />
      <span className="hand-note-text">{s.text}</span>
    </button>
  )
}
