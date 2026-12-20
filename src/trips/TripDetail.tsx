import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type FoodStamp } from '../db/schema'
import { FoodSticker } from '../components/FoodSticker'
import { fallbackColor, useCountryColors } from '../lib/countryColors'
import { EmptyState } from '../components/ui/EmptyState'
import { formatDate } from '../lib/dates'
import { AddMenu } from '../components/AddMenu'
import { ItemSheets, type ItemSheet } from './ItemSheets'
import { loadLastCity } from './lastCity'
import { TripForm } from './TripForm'
import { ArchiveSheet } from './ArchiveSheet'

type Sheet = ItemSheet | { kind: 'trip' } | { kind: 'archive' }

export function TripDetail({ tripId, onBack, onScrapbook }: { tripId: string; onBack: () => void; onScrapbook: () => void }) {
  const trip = useLiveQuery(() => db.trips.get(tripId), [tripId])
  const stamps = useLiveQuery(() => db.foodStamps.where('tripId').equals(tripId).sortBy('date'), [tripId])
  const entryCount = useLiveQuery(() => db.entries.where('tripId').equals(tripId).count(), [tripId])
  const [sheet, setSheet] = useState<Sheet>({ kind: 'none' })
  const colors = useCountryColors()

  if (trip === undefined) return <main className="screen" />
  if (trip === null) {
    return (
      <main className="screen">
        <EmptyState title="Trip not found" />
      </main>
    )
  }

  const cities = trip.cities ?? []
  // Group stamps by city, in the trip's city order, then any others.
  const groups = new Map<string, { label: string; country: string; items: FoodStamp[] }>()
  for (const c of cities) groups.set(`${c.city}|${c.country}`, { label: c.city, country: c.country, items: [] })
  for (const s of stamps ?? []) {
    const key = `${s.city}|${s.country}`
    if (!groups.has(key)) groups.set(key, { label: s.city, country: s.country, items: [] })
    groups.get(key)!.items.push(s)
  }
  const filled = [...groups.values()].filter((g) => g.items.length)

  const openAdd = async (kind: 'addStamp' | 'addEntry') => setSheet({ kind, city: await loadLastCity(trip) })

  return (
    <main className="screen">
      <div className="topbar">
        <button type="button" className="link-btn back" onClick={onBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Trips
        </button>
        <button type="button" className="link-btn" onClick={() => setSheet({ kind: 'trip' })}>Edit</button>
      </div>

      <header className="trip-head">
        <h1>{trip.title}</h1>
        <p className="muted">
          {formatDate(trip.startDate)}
          {trip.endDate ? ` – ${formatDate(trip.endDate)}` : ''}
        </p>
        {trip.photosRemovedAt && <p className="badge">Archived · photos removed from phone</p>}
        {cities.length > 0 && <p className="hand route">{cities.map((c) => c.city).join(' → ')}</p>}
      </header>

      <button type="button" className="scrapbook-link" onClick={onScrapbook}>
        <span>
          <strong>Open scrapbook</strong>
          <span className="muted">
            Day by day · {entryCount ?? 0} entr{entryCount === 1 ? 'y' : 'ies'}, {stamps?.length ?? 0} stamp{stamps?.length === 1 ? '' : 's'}
          </span>
        </span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>

      {stamps && stamps.length === 0 && (
        <EmptyState title="No food stamps yet" hint="Tap + to add the first thing you ate." />
      )}

      {filled.map((g) => (
        <section key={g.label} className="city-group">
          <h2>
            {g.label} <span className="count">{g.items.length}</span>
          </h2>
          <div className="sticker-row">
            {g.items.map((s) => (
              <FoodSticker
                key={s.id}
                stamp={s}
                color={(colors?.get(g.country) ?? fallbackColor(g.country)).page}
                onOpen={() => setSheet({ kind: 'editStamp', stamp: s })}
              />
            ))}
          </div>
        </section>
      ))}

      <div className="trip-actions">
        <button type="button" className="btn secondary" onClick={() => setSheet({ kind: 'archive' })}>
          Archive trip
        </button>
      </div>

      <AddMenu onStamp={() => openAdd('addStamp')} onEntry={() => openAdd('addEntry')} />

      {sheet.kind !== 'trip' && sheet.kind !== 'archive' && (
        <ItemSheets trip={trip} sheet={sheet} onClose={() => setSheet({ kind: 'none' })} />
      )}
      {sheet.kind === 'archive' && <ArchiveSheet trip={trip} onClose={() => setSheet({ kind: 'none' })} />}
      {sheet.kind === 'trip' && <TripForm trip={trip} onClose={() => setSheet({ kind: 'none' })} onDeleted={onBack} />}
    </main>
  )
}
