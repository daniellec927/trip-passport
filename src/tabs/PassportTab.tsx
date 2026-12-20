import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type FoodStamp } from '../db/schema'
import { EmptyState } from '../components/ui/EmptyState'
import { FoodSticker } from '../components/FoodSticker'
import { SwatchPicker } from '../components/SwatchPicker'
import { Sheet } from '../components/ui/Sheet'
import { StampForm } from '../trips/StampForm'
import { ensureCountryColors, fallbackColor, setCountryColor, useCountryColors } from '../lib/countryColors'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

type CityGroup = { city: string; stamps: FoodStamp[] }
type CountryGroup = { country: string; cities: CityGroup[]; count: number }

function group(stamps: FoodStamp[]): CountryGroup[] {
  const byCountry = new Map<string, Map<string, FoodStamp[]>>()
  for (const s of stamps) {
    const cities = byCountry.get(s.country) ?? new Map<string, FoodStamp[]>()
    cities.set(s.city, [...(cities.get(s.city) ?? []), s])
    byCountry.set(s.country, cities)
  }
  // Countries and cities in the order you first ate there; stamps oldest first.
  // Ties are broken by when they were added (ids are random, so they can't).
  const key = (s: FoodStamp) => `${s.date}|${String(s.createdAt).padStart(15, '0')}`
  const first = (list: FoodStamp[]) => list.reduce((m, s) => (key(s) < m ? key(s) : m), '~')
  return [...byCountry]
    .map(([country, cities]) => {
      const cityGroups = [...cities]
        .map(([city, list]) => ({ city, stamps: list.sort((a, b) => key(a).localeCompare(key(b))) }))
        .sort((a, b) => first(a.stamps).localeCompare(first(b.stamps)))
      return { country, cities: cityGroups, count: cityGroups.reduce((n, c) => n + c.stamps.length, 0) }
    })
    .sort((a, b) => first(a.cities[0].stamps).localeCompare(first(b.cities[0].stamps)))
}

export function PassportTab() {
  const stamps = useLiveQuery(() => db.foodStamps.toArray())
  const trips = useLiveQuery(() => db.trips.toArray())
  const colors = useCountryColors()
  const [openId, setOpenId] = useState<string>()
  const [country, setCountry] = useState<string>()
  const [recolor, setRecolor] = useState(false)

  // Older countries (from before colors existed) get one now.
  useEffect(() => {
    if (stamps?.length) ensureCountryColors(stamps.map((s) => s.country))
  }, [stamps])

  if (!stamps || !trips) return <main className="screen" />

  const groups = group(stamps)
  const cityCount = groups.reduce((n, g) => n + g.cities.length, 0)
  const page = groups.find((g) => g.country === country) ?? groups[0]
  const colorOf = (c: string) => colors?.get(c) ?? fallbackColor(c)
  const pageColor = page ? colorOf(page.country) : undefined
  const open = openId ? stamps.find((s) => s.id === openId) : undefined
  const openTrip = open ? trips.find((t) => t.id === open.tripId) : undefined
  const used = new Set([...(colors?.values() ?? [])].map((c) => c.key as string))

  return (
    <main className="screen passport">
      <header className="screen-header">
        <div>
          <p className="hand kicker">every dish I tried</p>
          <h1>Food Passport</h1>
        </div>
      </header>
      {stamps.length > 0 && (
        <p className="passport-count">
          <strong>{plural(stamps.length, 'dish', 'dishes')}</strong> in {plural(cityCount, 'city', 'cities')}
        </p>
      )}

      {stamps.length === 0 && (
        <EmptyState title="No stickers yet" hint="Food stamps from all your trips collect here, one colored page per country." />
      )}

      {groups.length > 0 && (
        <nav className="country-tabs" aria-label="Countries">
          {groups.map((g) => {
            const c = colorOf(g.country)
            const active = g.country === page?.country
            return (
              <button
                key={g.country}
                type="button"
                aria-current={active ? 'page' : undefined}
                style={{ borderColor: c.page, background: active ? c.page : 'transparent', color: active ? '#FFFDF7' : c.page }}
                onClick={() => setCountry(g.country)}
              >
                {g.country.toUpperCase()} <span className="tab-count">{g.count}</span>
              </button>
            )
          })}
        </nav>
      )}

      {page && pageColor && (
        <section
          className="booklet-page"
          aria-label={`${page.country} page`}
          style={{ ['--page' as string]: pageColor.page, ['--corner' as string]: pageColor.corner }}
        >
          <span className="corner tl" aria-hidden="true" />
          <span className="corner br" aria-hidden="true" />
          <button type="button" className="page-color-btn" onClick={() => setRecolor(true)}>
            <span className="swatch-dot" style={{ background: pageColor.page, borderColor: pageColor.corner }} aria-hidden="true" />
            Page color
          </button>
          {page.cities.map((c) => (
            <div key={c.city} className="booklet-city">
              <h2 className="city-pill">
                {c.city.toUpperCase()} · {c.stamps.length}
              </h2>
              <div className="sticker-cloud">
                {c.stamps.map((s) => (
                  <FoodSticker key={s.id} stamp={s} color={pageColor.page} onOpen={() => setOpenId(s.id)} />
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {recolor && page && (
        <Sheet title={`${page.country} page color`} onClose={() => setRecolor(false)}>
          <div className="form">
            <SwatchPicker
              label={`Page color for ${page.country}`}
              value={colors?.get(page.country)?.key}
              used={used}
              onChange={async (k) => {
                if (k) await setCountryColor(page.country, k)
                setRecolor(false)
              }}
            />
            <p className="muted small">A ring means another country already uses that color. You can still pick it.</p>
          </div>
        </Sheet>
      )}

      {open && openTrip && <StampForm trip={openTrip} stamp={open} onClose={() => setOpenId(undefined)} />}
    </main>
  )
}
