import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { formatDate } from '../lib/dates'
import { TripDetail } from '../trips/TripDetail'
import { Scrapbook } from '../trips/Scrapbook'
import { TripForm } from '../trips/TripForm'

export function TripsTab({
  tripId,
  view,
  openTrip,
}: {
  tripId?: string
  view?: 'scrapbook'
  openTrip: (id?: string, view?: 'scrapbook') => void
}) {
  const [creating, setCreating] = useState(false)
  const trips = useLiveQuery(async () => {
    const all = await db.trips.orderBy('startDate').reverse().toArray()
    return all.filter((t) => !t.archived)
  })
  const counts = useLiveQuery(async () => {
    const m = new Map<string, number>()
    await db.foodStamps.each((s) => m.set(s.tripId, (m.get(s.tripId) ?? 0) + 1))
    return m
  })

  if (tripId && view === 'scrapbook') return <Scrapbook tripId={tripId} onBack={() => openTrip(tripId)} />
  if (tripId) return <TripDetail tripId={tripId} onBack={() => openTrip(undefined)} onScrapbook={() => openTrip(tripId, 'scrapbook')} />

  return (
    <main className="screen">
      <header className="screen-header">
        <h1>Trips</h1>
        <span className="hand">bon voyage</span>
      </header>

      {trips === undefined ? null : trips.length === 0 ? (
        <EmptyState title="No trips yet" hint="Tap + to start your first trip." />
      ) : (
        <ul className="list">
          {trips.map((t) => (
            <li key={t.id}>
              <button type="button" className="card-btn" onClick={() => openTrip(t.id)}>
                <Card>
                  <h2 style={{ fontSize: 22 }}>{t.title}</h2>
                  <p className="muted" style={{ margin: '4px 0 0' }}>
                    {formatDate(t.startDate)}
                    {t.endDate ? ` – ${formatDate(t.endDate)}` : ''}
                  </p>
                  <p className="trip-card-foot">
                    <span className="hand">{(t.cities ?? []).map((c) => c.city).join(' · ')}</span>
                    <span className="muted">
                      {counts?.get(t.id) ?? 0} stamps{t.photosRemovedAt ? ' · archived' : ''}
                    </span>
                  </p>
                </Card>
              </button>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="fab" aria-label="New trip" onClick={() => setCreating(true)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
      </button>

      {creating && <TripForm onClose={() => setCreating(false)} onSaved={(id) => openTrip(id)} />}
    </main>
  )
}
