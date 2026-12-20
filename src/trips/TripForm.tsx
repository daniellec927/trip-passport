import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Trip, type TripCity } from '../db/schema'
import { addTrip, deleteTrip, updateTrip } from '../db/repo'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { todayLocal } from '../lib/dates'
import { PhotoPicker } from '../components/PhotoPicker'
import { ThemeSongsSheet } from './ThemeSongsSheet'
import { SwatchPicker } from '../components/SwatchPicker'
import { savePhoto } from '../lib/photos'
import { colorByKey, ensureCountryColors, fallbackColor, setCountryColor, useCountryColors, type PaletteKey } from '../lib/countryColors'
import { LANDMARKS, LANDMARK_KEYS, landmarkFor, type LandmarkKey } from '../lib/landmarks'
import { LandmarkArt } from '../components/TripStamp'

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
  const [coverFile, setCoverFile] = useState<File>()
  const [coverRemoved, setCoverRemoved] = useState(false)
  const [picked, setPicked] = useState<Record<string, PaletteKey | undefined>>({})
  const [saving, setSaving] = useState(false)
  const [landmark, setLandmark] = useState<LandmarkKey | undefined>(trip?.landmark)
  // After the trip is saved, the optional Theme songs step opens.
  const [songsFor, setSongsFor] = useState<string>()
  const savedTrip = useLiveQuery(() => (songsFor ? db.trips.get(songsFor) : undefined), [songsFor])
  const colors = useCountryColors()
  const usedKeys = new Set([...(colors?.values() ?? [])].map((c) => c.key as string))
  // Countries typed here that don't have a page color yet.
  const newCountries = [...new Set(cities.map((c) => c.country.trim()).filter(Boolean))].filter((c) => colors && !colors.has(c))

  const knownCountries = useLiveQuery(async () => {
    const trips = await db.trips.toArray()
    return [...new Set([...DEFAULT_COUNTRIES, ...trips.flatMap((t) => (t.cities ?? []).map((c) => c.country))])].filter(Boolean)
  }, [])

  const setCity = (i: number, patch: Partial<TripCity>) =>
    setCities((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const addCityRow = () => setCities((cs) => [...cs, { city: '', country: cs.at(-1)?.country ?? '' }])
  const removeCityRow = (i: number) => setCities((cs) => cs.filter((_, j) => j !== i))

  // Preview the drawings in the first country's page color.
  const firstCountry = cities.find((c) => c.country.trim())?.country.trim() ?? ''
  const pc = (firstCountry && (colors?.get(firstCountry) ?? colorByKey(picked[firstCountry]))) || fallbackColor(firstCountry || 'x')
  const previewStyle = { ['--ink-c' as string]: pc.page, ['--sun-c' as string]: pc.corner }
  const autoMark = landmarkFor({ id: trip?.id ?? title, cities, landmark: undefined })

  const save = async () => {
    const cleanCities = cities
      .map((c) => ({ city: c.city.trim(), country: c.country.trim() }))
      .filter((c) => c.city)
    if (!title.trim()) return setError('Give the trip a name.')
    if (!cleanCities.length) return setError('Add at least one city.')
    if (cleanCities.some((c) => !c.country)) return setError('Each city needs a country.')
    if (endDate && endDate < startDate) return setError('The end date is before the start date.')
    if (saving) return
    setSaving(true)
    let coverPhotoId = coverRemoved ? undefined : trip?.coverPhotoId
    if (coverFile) coverPhotoId = await savePhoto(coverFile)
    if (trip?.coverPhotoId && trip.coverPhotoId !== coverPhotoId) await db.photos.delete(trip.coverPhotoId)
    // Colors you picked first, then an unused one for anything you skipped.
    for (const [country, key] of Object.entries(picked)) if (key && newCountries.includes(country)) await setCountryColor(country, key)
    await ensureCountryColors(cleanCities.map((c) => c.country))
    const data = { title: title.trim(), startDate, endDate: endDate || undefined, cities: cleanCities, coverPhotoId, landmark }
    const id = trip ? trip.id : await addTrip({ ...data, people: [] })
    if (trip) await updateTrip(trip.id, data)
    setSongsFor(id)
  }

  if (songsFor) {
    if (!savedTrip) return null
    return (
      <ThemeSongsSheet
        trip={savedTrip}
        onClose={() => {
          onSaved?.(songsFor)
          onClose()
        }}
      />
    )
  }

  return (
    <Sheet
      title={trip ? 'Edit trip' : 'New trip'}
      onClose={onClose}
      footer={
        <Button className="wide" onClick={save} disabled={saving}>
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

        {newCountries.map((country) => (
          <div className="field" key={country}>
            <span>Page color for {country}</span>
            <SwatchPicker
              label={`Page color for ${country}`}
              allowAuto
              used={usedKeys}
              value={picked[country]}
              onChange={(k) => setPicked((p) => ({ ...p, [country]: k }))}
            />
            <p className="muted small">Skip it and an unused color is picked for you. You can change it later on its Passport page.</p>
          </div>
        ))}

        <div className="field">
          <span id="landmark-label">Stamp drawing</span>
          <div className="landmark-picker" role="radiogroup" aria-labelledby="landmark-label" style={previewStyle}>
            <button type="button" role="radio" aria-checked={!landmark} className={`landmark-opt${!landmark ? ' on' : ''}`} onClick={() => setLandmark(undefined)}>
              <span className="landmark-thumb"><LandmarkArt mark={autoMark} /></span>
              <span>Auto</span>
            </button>
            {LANDMARK_KEYS.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={landmark === k} className={`landmark-opt${landmark === k ? ' on' : ''}`} onClick={() => setLandmark(k)}>
                <span className="landmark-thumb"><LandmarkArt mark={k} /></span>
                <span>{LANDMARKS[k].name}</span>
              </button>
            ))}
          </div>
          <p className="muted small">Auto picks one from your first city (Busan gets the bridge, Kyoto the torii).</p>
        </div>

        <div className="field">
          <span>Cover photo</span>
          <PhotoPicker
            file={coverFile}
            existingId={coverRemoved ? undefined : trip?.coverPhotoId}
            onPick={(f) => { setCoverFile(f); setCoverRemoved(false) }}
            onClear={() => { setCoverFile(undefined); setCoverRemoved(true) }}
          />
          <p className="muted small">Kept with the trip. The stamp shows the drawing above.</p>
        </div>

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
