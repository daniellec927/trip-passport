import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Trip } from '../db/schema'
import { EmptyState } from '../components/ui/EmptyState'
import { TripStamp } from '../components/TripStamp'
import { TripDetail } from '../trips/TripDetail'
import { Scrapbook } from '../trips/Scrapbook'
import { TripForm } from '../trips/TripForm'
import { fallbackColor, useCountryColors } from '../lib/countryColors'

/** Trips grouped under a strip of tape per country (a trip goes under its first city's country). */
function byCountry(trips: Trip[]) {
  const m = new Map<string, Trip[]>()
  for (const t of trips) {
    const c = t.cities?.[0]?.country ?? 'Somewhere'
    m.set(c, [...(m.get(c) ?? []), t])
  }
  return [...m]
}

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
  const colors = useCountryColors()
  const trips = useLiveQuery(async () => {
    const all = await db.trips.orderBy('startDate').reverse().toArray()
    return all.filter((t) => !t.archived)
  })

  if (tripId && view === 'scrapbook') return <Scrapbook tripId={tripId} onBack={() => openTrip(tripId)} />
  if (tripId) return <TripDetail tripId={tripId} onBack={() => openTrip(undefined)} onScrapbook={() => openTrip(tripId, 'scrapbook')} />

  const colorOf = (country: string) => colors?.get(country) ?? fallbackColor(country)

  return (
    <main className="screen">
      <header className="screen-header">
        <div>
          <p className="hand kicker">my travel collection</p>
          <h1>Trips</h1>
        </div>
        <button type="button" className="btn pill" onClick={() => setCreating(true)}>+ New trip</button>
      </header>

      {trips === undefined ? null : trips.length === 0 ? (
        <EmptyState title="No trips yet" hint="Tap New trip to start your first one." />
      ) : (
        byCountry(trips).map(([country, list]) => (
          <section key={country} className="stamp-sheet" aria-label={country}>
            <h2 className="tape-label" style={{ ['--tape' as string]: colorOf(country).page }}>{country.toUpperCase()}</h2>
            <div className="trip-stamps">
              {list.map((t) => (
                <TripStamp key={t.id} trip={t} color={colorOf(country)} onOpen={() => openTrip(t.id)} />
              ))}
            </div>
          </section>
        ))
      )}

      {creating && <TripForm onClose={() => setCreating(false)} onSaved={(id) => openTrip(id)} />}
    </main>
  )
}
