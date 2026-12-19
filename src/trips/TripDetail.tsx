import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type FoodStamp, type TripCity } from '../db/schema'
import { StampCard } from '../components/StampCard'
import { EmptyState } from '../components/ui/EmptyState'
import { formatDate } from '../lib/dates'
import { StampForm } from './StampForm'
import { loadLastCity } from './lastCity'
import { TripForm } from './TripForm'
import { ArchiveSheet } from './ArchiveSheet'

type Sheet = { kind: 'none' } | { kind: 'add'; city?: TripCity } | { kind: 'edit'; stamp: FoodStamp } | { kind: 'trip' } | { kind: 'archive' }

export function TripDetail({ tripId, onBack }: { tripId: string; onBack: () => void }) {
  const trip = useLiveQuery(() => db.trips.get(tripId), [tripId])
  const stamps = useLiveQuery(() => db.foodStamps.where('tripId').equals(tripId).sortBy('date'), [tripId])
  const [sheet, setSheet] = useState<Sheet>({ kind: 'none' })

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
  const groups = new Map<string, { label: string; items: FoodStamp[] }>()
  for (const c of cities) groups.set(`${c.city}|${c.country}`, { label: c.city, items: [] })
  for (const s of stamps ?? []) {
    const key = `${s.city}|${s.country}`
    if (!groups.has(key)) groups.set(key, { label: s.city, items: [] })
    groups.get(key)!.items.push(s)
  }
  const filled = [...groups.values()].filter((g) => g.items.length)

  const openAdd = async () => setSheet({ kind: 'add', city: await loadLastCity(trip) })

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
        {cities.length > 0 && <p className="hand">{cities.map((c) => c.city).join(' → ')}</p>}
      </header>

      {stamps && stamps.length === 0 && (
        <EmptyState title="No food stamps yet" hint="Tap the + button to add the first thing you ate." />
      )}

      {filled.map((g) => (
        <section key={g.label} className="city-group">
          <h2>
            {g.label} <span className="count">{g.items.length}</span>
          </h2>
          <div className="stamp-grid">
            {g.items.map((s) => (
              <StampCard key={s.id} stamp={s} onOpen={() => setSheet({ kind: 'edit', stamp: s })} />
            ))}
          </div>
        </section>
      ))}

      <div className="trip-actions">
        <button type="button" className="btn secondary" onClick={() => setSheet({ kind: 'archive' })}>
          Archive trip
        </button>
      </div>

      <button type="button" className="fab" aria-label="Add food stamp" onClick={openAdd}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
      </button>

      {sheet.kind === 'add' && <StampForm trip={trip} initialCity={sheet.city} onClose={() => setSheet({ kind: 'none' })} />}
      {sheet.kind === 'edit' && <StampForm trip={trip} stamp={sheet.stamp} onClose={() => setSheet({ kind: 'none' })} />}
      {sheet.kind === 'archive' && <ArchiveSheet trip={trip} onClose={() => setSheet({ kind: 'none' })} />}
      {sheet.kind === 'trip' && <TripForm trip={trip} onClose={() => setSheet({ kind: 'none' })} onDeleted={onBack} />}
    </main>
  )
}
