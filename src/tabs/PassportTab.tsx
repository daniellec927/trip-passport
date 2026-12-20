import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type FoodStamp } from '../db/schema'
import { EmptyState } from '../components/ui/EmptyState'
import { RoundStamp } from '../components/RoundStamp'
import { StampForm } from '../trips/StampForm'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Small stable tilt from the id, so stamps look hand-pressed but don't move between renders. */
function tiltFor(id: string) {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0
  return ((Math.abs(h) % 7) - 3) * 2
}

type CityGroup = { city: string; stamps: FoodStamp[] }
type CountryGroup = { country: string; cities: CityGroup[]; count: number }

function group(stamps: FoodStamp[]): CountryGroup[] {
  const byCountry = new Map<string, Map<string, FoodStamp[]>>()
  for (const s of stamps) {
    const cities = byCountry.get(s.country) ?? new Map<string, FoodStamp[]>()
    const list = cities.get(s.city) ?? []
    list.push(s)
    cities.set(s.city, list)
    byCountry.set(s.country, cities)
  }
  // Countries and cities in the order you first ate there; stamps oldest first.
  // Sort key: earliest date, then earliest added (ids are random, so they can't break ties).
  const first = (list: FoodStamp[]) =>
    list.reduce((m, s) => {
      const k = `${s.date}|${String(s.createdAt).padStart(15, '0')}`
      return k < m ? k : m
    }, '~')
  return [...byCountry]
    .map(([country, cities]) => {
      const cityGroups = [...cities]
        .map(([city, list]) => ({ city, stamps: list.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt) }))
        .sort((a, b) => first(a.stamps).localeCompare(first(b.stamps)))
      return { country, cities: cityGroups, count: cityGroups.reduce((n, c) => n + c.stamps.length, 0) }
    })
    .sort((a, b) => first(a.cities[0].stamps).localeCompare(first(b.cities[0].stamps)))
}

export function PassportTab() {
  const stamps = useLiveQuery(() => db.foodStamps.toArray())
  const trips = useLiveQuery(() => db.trips.toArray())
  const [openId, setOpenId] = useState<string>()

  if (!stamps || !trips) return <main className="screen" />

  const groups = group(stamps)
  const cityCount = groups.reduce((n, g) => n + g.cities.length, 0)
  const open = openId ? stamps.find((s) => s.id === openId) : undefined
  const openTrip = open ? trips.find((t) => t.id === open.tripId) : undefined

  return (
    <main className="screen passport">
      <header className="passport-head">
        <p className="hand">food passport</p>
        <h1>Passport</h1>
        {stamps.length > 0 && (
          <p className="passport-count">
            <strong>{plural(stamps.length, 'dish', 'dishes')}</strong> in {plural(cityCount, 'city', 'cities')}
          </p>
        )}
      </header>

      {stamps.length === 0 && (
        <EmptyState title="No stamps yet" hint="Food stamps from all your trips will collect here, by country and city." />
      )}

      {groups.map((g) => (
        <section key={g.country} className="country" aria-label={g.country}>
          <h2 className="country-head">
            <span>{g.country}</span>
            <span className="count">{g.count}</span>
          </h2>
          {g.cities.map((c) => (
            <div key={c.city} className="city-block">
              <h3 className="city-head">
                {c.city} <span className="muted">· {plural(c.stamps.length, 'dish', 'dishes')}</span>
              </h3>
              <div className="round-grid">
                {c.stamps.map((s) => (
                  <RoundStamp key={s.id} stamp={s} tilt={tiltFor(s.id)} onOpen={() => setOpenId(s.id)} />
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}

      {open && openTrip && <StampForm trip={openTrip} stamp={open} onClose={() => setOpenId(undefined)} />}
    </main>
  )
}
