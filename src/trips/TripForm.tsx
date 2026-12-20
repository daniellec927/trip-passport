import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Trip, type TripCity } from '../db/schema'
import { addTrip, deleteTrip, updateTrip } from '../db/repo'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { todayLocal } from '../lib/dates'

const DEFAULT_COUNTRIES = ['South Korea', 'Japan']

export function TripForm({ trip, onClose, onSaved, onDeleted }: {
  trip?: Trip
  onClose: () => void
  onSaved?: (id: string) => void
  onDeleted?: () => void
}) {
  const [title, setTitle] = useState(trip?.title ?? '')
  const [startDate, setStartDate] = useState(trip?.startDate ?? todayLocal())
  const [endDate, setEndDate] = useState(trip?.endDate ?? '')
  const [cities, setCities] = useState<TripCity[]>(trip?.cities?.length ? trip.cities : [{ city: '', country: '' }])
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const knownCountries = useLiveQuery(async () => {
    const trips = await db.trips.toArray()
    return [...new Set([...DEFAULT_COUNTRIES, ...trips.flatMap((t) => (t.cities ?? []).map((c) => c.country))])].filter(Boolean)
  }, [])

  const setCity = (i: number, patch: Partial<TripCity>) =>
    setCities((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const addCityRow = () => setCities((cs) => [...cs, { city: '', country: cs.at(-1)?.country ?? '' }])
  const removeCityRow = (i: number) => setCities((cs) => cs.filter((_, j) => j !== i))

  const save = async () => {
    const cleanCities = cities
      .map((c) => ({ city: c.city.trim(), country: c.country.trim() }))
      .filter((c) => c.city)
    if (!title.trim()) return setError('Give the trip a name.')
    if (!cleanCities.length) return setError('Add at least one city.')
    if (cleanCities.some((c) => !c.country)) return setError('Each city needs a country.')
    if (endDate && endDate < startDate) return setError('The end date is before the start date.')
    const data = { title: title.trim(), startDate, endDate: endDate || undefined, cities: cleanCities }
    if (trip) {
      await updateTrip(trip.id, data)
      onSaved?.(trip.id)
    } else {
      const id = await addTrip({ ...data, people: [] })
      onSaved?.(id)
    }
    onClose()
  }

  return (
    <Sheet
      title={trip ? 'Edit trip' : 'New trip'}
      onClose={onClose}
      footer={
        <Button className="wide" onClick={save}>
          {trip ? 'Save trip' : 'Create trip'}
        </Button>
      }
    >
      <form className="form" onSubmit={(e) => { e.preventDefault(); save() }}>
        <label className="field">
          <span>Trip name</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Busan with Mom" enterKeyHint="next" />
        </label>

        <div className="field-row">
          <label className="field">
            <span>Start</span>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
          </label>
          <label className="field">
            <span>End</span>
            <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
          </label>
        </div>

        <fieldset className="field">
          <legend>Cities</legend>
          <ol className="city-rows">
            {cities.map((c, i) => (
              <li key={i}>
                <input aria-label={`City ${i + 1}`} value={c.city} placeholder="City" onChange={(e) => setCity(i, { city: e.target.value })} />
                <input aria-label={`Country for city ${i + 1}`} value={c.country} placeholder="Country" list="country-list" onChange={(e) => setCity(i, { country: e.target.value })} />
                {cities.length > 1 && (
                  <button type="button" className="icon-btn" aria-label={`Remove city ${i + 1}`} onClick={() => removeCityRow(i)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" /></svg>
                  </button>
                )}
              </li>
            ))}
          </ol>
          <datalist id="country-list">
            {knownCountries?.map((c) => <option key={c} value={c} />)}
          </datalist>
          <button type="button" className="chip" onClick={addCityRow}>+ Add city</button>
        </fieldset>

        {error && <p className="error" role="alert">{error}</p>}

        {trip && (
          <div className="danger-zone">
            <button type="button" className="btn danger secondary" onClick={() => setConfirmDelete(true)}>
              Delete trip
            </button>
          </div>
        )}
      </form>
      {confirmDelete && trip && (
        <ConfirmDialog
          title="Delete this whole trip?"
          message={`"${trip.title}" and all its entries, stamps and photos will be removed from this phone. Export a backup first if you want to keep them.`}
          confirmLabel="Delete trip"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            await deleteTrip(trip.id)
            onDeleted?.()
          }}
        />
      )}
    </Sheet>
  )
}
