import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type FoodStamp, type LogEntry } from '../db/schema'
import { StampCard } from '../components/StampCard'
import { EntryCard } from '../components/EntryCard'
import { AddMenu } from '../components/AddMenu'
import { EmptyState } from '../components/ui/EmptyState'
import { ItemSheets, type ItemSheet } from './ItemSheets'
import { loadLastCity } from './lastCity'

type Item = { kind: 'entry'; at: number; entry: LogEntry } | { kind: 'stamp'; at: number; stamp: FoodStamp }

function parseDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function dayLabel(iso: string) {
  return parseDate(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

/** Day 1 is the trip's start date. Dates before the trip get no number. */
function dayNumber(iso: string, start: string): number | undefined {
  const n = Math.round((parseDate(iso).getTime() - parseDate(start).getTime()) / 86_400_000) + 1
  return n >= 1 ? n : undefined
}

/** Small stable tilt from the id, so cards don't jump around on every render. */
function tiltFor(id: string) {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0
  return ((Math.abs(h) % 5) - 2) * 0.8
}

export function Scrapbook({ tripId, onBack }: { tripId: string; onBack: () => void }) {
  const trip = useLiveQuery(() => db.trips.get(tripId), [tripId])
  const entries = useLiveQuery(() => db.entries.where('tripId').equals(tripId).toArray(), [tripId])
  const stamps = useLiveQuery(() => db.foodStamps.where('tripId').equals(tripId).toArray(), [tripId])
  const [sheet, setSheet] = useState<ItemSheet>({ kind: 'none' })

  if (!trip || !entries || !stamps) return <main className="screen" />

  // Mix entries and stamps, grouped by date. Within a day, the order they were added.
  const byDay = new Map<string, Item[]>()
  for (const e of entries) {
    const list = byDay.get(e.date) ?? []
    list.push({ kind: 'entry', at: e.time ? Date.parse(`${e.date}T${e.time}`) : e.createdAt, entry: e })
    byDay.set(e.date, list)
  }
  for (const s of stamps) {
    const list = byDay.get(s.date) ?? []
    list.push({ kind: 'stamp', at: s.createdAt, stamp: s })
    byDay.set(s.date, list)
  }
  const days = [...byDay.keys()].sort()

  const openAdd = async (kind: 'addStamp' | 'addEntry') => setSheet({ kind, city: await loadLastCity(trip) })

  return (
    <main className="screen scrapbook">
      <div className="topbar">
        <button type="button" className="link-btn back" onClick={onBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {trip.title}
        </button>
      </div>

      <header className="trip-head">
        <p className="hand">scrapbook</p>
        <h1>{trip.title}</h1>
      </header>

      {days.length === 0 && (
        <EmptyState title="Nothing here yet" hint="Tap + to add an entry or a food stamp. They'll show up day by day." />
      )}

      {days.map((d) => {
        const n = dayNumber(d, trip.startDate)
        const items = byDay.get(d)!.sort((a, b) => a.at - b.at)
        return (
          <section key={d} className="day" aria-label={dayLabel(d)}>
            <h2 className="day-head">
              {n && <span className="day-num">Day {n}</span>}
              <span className="day-date">{dayLabel(d)}</span>
            </h2>
            <div className="day-items">
              {items.map((it) =>
                it.kind === 'entry' ? (
                  <EntryCard
                    key={it.entry.id}
                    entry={it.entry}
                    tilt={tiltFor(it.entry.id)}
                    onOpen={() => setSheet({ kind: 'editEntry', entry: it.entry })}
                  />
                ) : (
                  <StampCard key={it.stamp.id} stamp={it.stamp} onOpen={() => setSheet({ kind: 'editStamp', stamp: it.stamp })} />
                ),
              )}
            </div>
          </section>
        )
      })}

      <AddMenu onStamp={() => openAdd('addStamp')} onEntry={() => openAdd('addEntry')} />
      <ItemSheets trip={trip} sheet={sheet} onClose={() => setSheet({ kind: 'none' })} />
    </main>
  )
}
