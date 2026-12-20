import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type FoodStamp, type LogEntry, type PageSticker } from '../db/schema'
import { FoodSticker } from '../components/FoodSticker'
import { AddMenu } from '../components/AddMenu'
import { RansomTitle } from '../components/RansomTitle'
import { SongSticker } from '../components/SongSticker'
import { EmptyState } from '../components/ui/EmptyState'
import { usePhotoUrl } from '../lib/photos'
import { todayLocal } from '../lib/dates'
import { fallbackColor, tiltFor, useCountryColors } from '../lib/countryColors'
import { ItemSheets, type ItemSheet } from './ItemSheets'
import { loadLastCity } from './lastCity'
import { FreePage, type FreeItem } from './FreePage'
import { StickerForm, type StickerKind } from './StickerForm'
import { CityStampSticker, HandNote, PhotoSticker, TicketSticker } from '../components/PageStickers'
import { ITEM_HEIGHT } from '../lib/layout'
import { ExportPagesSheet } from './ExportPagesSheet'

type Item =
  | { kind: 'entry'; at: number; entry: LogEntry }
  | { kind: 'stamp'; at: number; stamp: FoodStamp }
  | { kind: 'sticker'; at: number; sticker: PageSticker }

const parseDate = (iso: string) => new Date(iso + 'T00:00')

/** Day 1 is the trip's start date. Dates before the trip get no number. */
function dayNumber(iso: string, start: string): number | undefined {
  const n = Math.round((parseDate(iso).getTime() - parseDate(start).getTime()) / 86_400_000) + 1
  return n >= 1 ? n : undefined
}

function Polaroid({ entry, onOpen }: { entry: LogEntry; onOpen: () => void }) {
  const url = usePhotoUrl(entry.photoIds[0], 'full')
  return (
    <button type="button" className="polaroid" style={{ ['--tilt' as string]: `${tiltFor(entry.id, 3)}deg` }} onClick={onOpen}>
      <span className="tape" aria-hidden="true" />
      {url ? <img src={url} alt="" /> : <span className="entry-photo-missing">Photo archived</span>}
      <span className="polaroid-caption">{entry.placeName || entry.city}</span>
    </button>
  )
}

function NoteCard({ entry, onOpen, withPlace }: { entry: LogEntry; onOpen: () => void; withPlace: boolean }) {
  return (
    <button type="button" className="note-card" style={{ ['--tilt' as string]: `${tiltFor(entry.id + 'n', 2) / 2}deg` }} onClick={onOpen}>
      <span className="tape small" aria-hidden="true" />
      {withPlace && entry.placeName && <span className="torn-label">{entry.placeName}</span>}
      {entry.note && <span className="note-text">{entry.note}</span>}
    </button>
  )
}

export function Scrapbook({ tripId, onBack }: { tripId: string; onBack: () => void }) {
  const trip = useLiveQuery(() => db.trips.get(tripId), [tripId])
  const entries = useLiveQuery(() => db.entries.where('tripId').equals(tripId).toArray(), [tripId])
  const stamps = useLiveQuery(() => db.foodStamps.where('tripId').equals(tripId).toArray(), [tripId])
  const colors = useCountryColors()
  const [sheet, setSheet] = useState<ItemSheet>({ kind: 'none' })
  const [picked, setPicked] = useState<string>()
  const stickers = useLiveQuery(() => db.stickers.where('tripId').equals(tripId).toArray(), [tripId])
  const [stickerSheet, setStickerSheet] = useState<{ kind: StickerKind; sticker?: PageSticker }>()
  const [arrange, setArrange] = useState(false)
  const [shuffles, setShuffles] = useState(0)
  const [exporting, setExporting] = useState(false)
  const articleRef = useRef<HTMLElement>(null)

  if (!trip || !entries || !stamps || !stickers) return <main className="screen" />

  // Mix entries and stamps by date. Within a day, the order they were added.
  const byDay = new Map<string, Item[]>()
  const push = (date: string, it: Item) => byDay.set(date, [...(byDay.get(date) ?? []), it])
  for (const e of entries) push(e.date, { kind: 'entry', at: e.time ? Date.parse(`${e.date}T${e.time}`) : e.createdAt, entry: e })
  for (const s of stamps) push(s.date, { kind: 'stamp', at: s.createdAt, stamp: s })
  for (const s of stickers) push(s.date, { kind: 'sticker', at: s.createdAt, sticker: s })
  const days = [...byDay.keys()].sort()

  const today = todayLocal()
  const day = picked && byDay.has(picked) ? picked : byDay.has(today) ? today : days.at(-1)
  const items = day ? byDay.get(day)!.sort((a, b) => a.at - b.at) : []
  const dayIdx = day ? days.indexOf(day) : -1

  // The page title is the city that shows up most that day.
  const cityCount = new Map<string, number>()
  for (const it of items) {
    if (it.kind === 'sticker') continue
    const c = it.kind === 'entry' ? it.entry.city : it.stamp.city
    cityCount.set(c, (cityCount.get(c) ?? 0) + 1)
  }
  const mainCity = [...cityCount].sort((a, b) => b[1] - a[1])[0]?.[0] ?? trip.cities?.[0]?.city ?? trip.title
  const countryOf = (c: string) => trip.cities?.find((x) => x.city === c)?.country ?? trip.cities?.[0]?.country ?? ''

  const openAdd = async (kind: 'addStamp' | 'addEntry') => setSheet({ kind, city: await loadLastCity(trip) })
  const stickerColor = (s: FoodStamp) => (colors?.get(s.country) ?? fallbackColor(s.country)).page
  const pageColor = (country: string) => colors?.get(country) ?? fallbackColor(country)
  const stampById = new Map(stamps.map((s) => [s.id, s]))

  // Everything on this day's page, each placed freely.
  const free: FreeItem[] = []
  for (const it of items) {
    if (it.kind === 'stamp') {
      const st = it.stamp
      free.push({ itemKey: `stamp:${st.id}`, kind: 'stamp', h: ITEM_HEIGHT.stamp, label: st.dish, node: <FoodSticker stamp={st} color={stickerColor(st)} onOpen={() => setSheet({ kind: 'editStamp', stamp: st })} /> })
    } else if (it.kind === 'entry') {
      const e = it.entry
      const open = () => setSheet({ kind: 'editEntry', entry: e })
      if (e.photoIds.length > 0) free.push({ itemKey: `photo:${e.id}`, kind: 'photo', h: ITEM_HEIGHT.photo, label: `photo of ${e.placeName || e.city}`, node: <Polaroid entry={e} onOpen={open} /> })
      if (e.note || (e.photoIds.length === 0 && e.placeName))
        free.push({ itemKey: `text:${e.id}`, kind: 'text', h: ITEM_HEIGHT.text, label: `note about ${e.placeName || e.city}`, node: <NoteCard entry={e} onOpen={open} withPlace={e.photoIds.length === 0} /> })
    } else {
      const sk = it.sticker
      const edit = () => setStickerSheet({ kind: sk.kind, sticker: sk })
      const key = `sticker:${sk.id}`
      if (sk.kind === 'ticket') free.push({ itemKey: key, kind: 'ticket', h: ITEM_HEIGHT.ticket, label: `${sk.mode === 'admission' ? 'ticket for' : 'ticket to'} ${sk.to}`, node: <TicketSticker s={sk} color={pageColor(countryOf(mainCity))} onOpen={edit} /> })
      else if (sk.kind === 'cityStamp') free.push({ itemKey: key, kind: 'cityStamp', h: ITEM_HEIGHT.cityStamp, label: `${sk.city} stamp`, node: <CityStampSticker s={sk} color={pageColor(sk.country)} onOpen={edit} /> })
      else if (sk.kind === 'photo') free.push({ itemKey: key, kind: 'photoSticker', h: ITEM_HEIGHT.photoSticker, label: 'photo sticker', node: <PhotoSticker s={sk} onOpen={edit} /> })
      else if (sk.kind === 'note') free.push({ itemKey: key, kind: 'note', h: ITEM_HEIGHT.note, label: 'handwritten note', node: <HandNote s={sk} onOpen={edit} /> })
      else {
        const st = stampById.get(sk.stampId)
        if (st) free.push({ itemKey: key, kind: 'food', h: ITEM_HEIGHT.food, label: `${st.dish} sticker`, node: <FoodSticker stamp={st} color={stickerColor(st)} onOpen={edit} /> })
      }
    }
  }
  // Theme songs sit on every day page and can be moved like the rest.
  const songColor = pageColor(countryOf(mainCity))
  for (const song of trip.themeSongs ?? [])
    free.push({ itemKey: `song:${song.id}`, kind: 'song', h: ITEM_HEIGHT.song, label: `theme song ${song.title}`, node: <SongSticker song={song} color={songColor.page} accent={songColor.corner} tilt={0} /> })
  const addSticker = (kind: StickerKind) => () => setStickerSheet({ kind })
  const stickerDay = day ?? (trip.startDate <= today && (!trip.endDate || today <= trip.endDate) ? today : trip.startDate)

  return (
    <main className="screen scrapbook-page">
      <div className="topbar">
        <button type="button" className="link-btn back" onClick={onBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span className="back-text">{countryOf(mainCity)} · <b>{trip.title}</b></span>
        </button>
      </div>

      {days.length > 1 && (
        <nav className="day-tabs" aria-label="Days">
          {days.map((d) => {
            const n = dayNumber(d, trip.startDate)
            return (
              <button key={d} type="button" aria-current={d === day ? 'page' : undefined} onClick={() => setPicked(d)}>
                {n ? `D${n}` : parseDate(d).getDate()}
              </button>
            )
          })}
        </nav>
      )}

      {!day ? (
        <EmptyState title="Nothing here yet" hint="Tap + to add an entry or a food stamp. Each day gets its own page." />
      ) : (
        <article ref={articleRef} className="day-page" data-day={day} aria-label={parseDate(day).toDateString()}>
          <header className="day-page-head">
            <RansomTitle text={mainCity} />
            <p className="day-date-hand">
              {dayNumber(day, trip.startDate) ? `Day ${dayNumber(day, trip.startDate)} · ` : ''}
              {parseDate(day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
            </p>
          </header>

          <div className="arrange-bar">
            {arrange && (
              <button type="button" className="chip" onClick={() => setShuffles((n) => n + 1)}>
                Shuffle
              </button>
            )}
            {!arrange && (
              <button type="button" className="chip" onClick={() => setExporting(true)}>
                Export
              </button>
            )}
            <button type="button" className={`chip${arrange ? ' on' : ''}`} aria-pressed={arrange} onClick={() => setArrange((a) => !a)}>
              {arrange ? 'Done' : 'Arrange'}
            </button>
          </div>

          <FreePage key={day} tripId={trip.id} date={day} items={free} arrange={arrange} shuffleSignal={shuffles} />

          {days.length > 1 && (
            <div className="day-turn">
              <button type="button" className="link-btn" disabled={dayIdx <= 0} onClick={() => setPicked(days[dayIdx - 1])}>‹ Previous day</button>
              <button type="button" className="link-btn" disabled={dayIdx >= days.length - 1} onClick={() => setPicked(days[dayIdx + 1])}>Next day ›</button>
            </div>
          )}
        </article>
      )}

      {!arrange && (
        <AddMenu
          onStamp={() => openAdd('addStamp')}
          onEntry={() => openAdd('addEntry')}
          extras={[
            { label: 'Ticket', onClick: addSticker('ticket') },
            { label: 'City stamp', onClick: addSticker('cityStamp') },
            { label: 'Note', onClick: addSticker('note') },
            { label: 'Food sticker', onClick: addSticker('food') },
            { label: 'Photo', onClick: addSticker('photo') },
          ]}
        />
      )}
      <ItemSheets trip={trip} sheet={sheet} onClose={() => setSheet({ kind: 'none' })} />
      {exporting && day && (
        <ExportPagesSheet
          trip={trip}
          days={days}
          day={day}
          dayLabel={(d) => (dayNumber(d, trip.startDate) ? `day${dayNumber(d, trip.startDate)}` : d)}
          goTo={setPicked}
          pageRef={articleRef}
          onClose={() => setExporting(false)}
        />
      )}
      {stickerSheet && (
        <StickerForm trip={trip} date={stickerSheet.sticker?.date ?? stickerDay} kind={stickerSheet.kind} sticker={stickerSheet.sticker} onClose={() => setStickerSheet(undefined)} />
      )}
    </main>
  )
}
