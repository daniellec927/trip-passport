import type { PageSticker } from '../db/schema'
import { LandmarkArt } from './TripStamp'
import { cityLandmark, landmarkFor } from '../lib/landmarks'
import type { PaletteColor } from '../lib/countryColors'

type Of<K extends PageSticker['kind']> = Extract<PageSticker, { kind: K }>

const fmtDate = (iso?: string) =>
  iso ? new Date(iso + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase() : ''

/** A train or flight ticket stub, like the V4 day page. */
export function TicketSticker({ s, color, onOpen }: { s: Of<'ticket'>; color: PaletteColor; onOpen: () => void }) {
  const meta = [fmtDate(s.ticketDate), s.time, s.seat && (s.mode === 'flight' ? `SEAT ${s.seat}` : s.seat)].filter(Boolean).join(' · ')
  return (
    <button type="button" className="ticket" style={{ ['--ink-c' as string]: color.page }} onClick={onOpen} aria-label={`${s.mode} ticket, ${s.from} to ${s.to}`}>
      <span className="ticket-head">{s.mode === 'flight' ? 'BOARDING PASS' : 'TRAIN TICKET'}</span>
      <span className="ticket-body">
        <span className="ticket-route">
          {s.from.toUpperCase()} {s.mode === 'flight' ? '✈' : '→'} {s.to.toUpperCase()}
        </span>
        {meta && <span className="ticket-meta">{meta}</span>}
      </span>
      <span className="ticket-barcode" aria-hidden="true" />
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
