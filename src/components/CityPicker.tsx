import { useState } from 'react'
import type { TripCity } from '../db/schema'
import { sameCity } from '../trips/lastCity'

/** Big city chips from the trip, plus "+ Other" for a city that isn't listed yet. */
export function CityPicker({
  tripCities,
  value,
  onChange,
}: {
  tripCities: TripCity[]
  value?: TripCity
  onChange: (c: TripCity | undefined) => void
}) {
  const [otherOpen, setOtherOpen] = useState(false)
  const [otherCity, setOtherCity] = useState('')
  const [otherCountry, setOtherCountry] = useState(tripCities.at(-1)?.country ?? '')
  // An item's city may not be in the trip list any more (edited trip).
  const [initial] = useState(value)
  const choices = initial && !tripCities.some((c) => sameCity(c, initial)) ? [...tripCities, initial] : tripCities

  const setOther = (city: string, country: string) => {
    setOtherCity(city)
    setOtherCountry(country)
    onChange(city.trim() ? { city: city.trim(), country: country.trim() } : undefined)
  }

  return (
    <div className="field" role="group" aria-label="City">
      <span>City</span>
      <div className="chips">
        {choices.map((c) => (
          <button
            key={`${c.city}|${c.country}`}
            type="button"
            className="chip big"
            aria-pressed={!otherOpen && !!value && sameCity(c, value)}
            onClick={() => {
              setOtherOpen(false)
              onChange(c)
            }}
          >
            {c.city}
          </button>
        ))}
        <button
          type="button"
          className="chip big"
          aria-pressed={otherOpen}
          onClick={() => {
            setOtherOpen(true)
            setOther(otherCity, otherCountry)
          }}
        >
          + Other
        </button>
      </div>
      {otherOpen && (
        <div className="field-row">
          <input aria-label="Other city" placeholder="City" value={otherCity} onChange={(e) => setOther(e.target.value, otherCountry)} />
          <input aria-label="Country" placeholder="Country" value={otherCountry} onChange={(e) => setOther(otherCity, e.target.value)} />
        </div>
      )}
    </div>
  )
}
