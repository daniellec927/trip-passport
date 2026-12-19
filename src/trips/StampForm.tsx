import { useState } from 'react'
import { db, type FoodStamp, type Trip, type TripCity } from '../db/schema'
import { addFoodStamp, deleteFoodStamp, setSetting, updateFoodStamp, updateTrip } from '../db/repo'
import { lastCityKey, sameCity } from './lastCity'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { StarRating } from '../components/StarRating'
import { PhotoPicker } from '../components/PhotoPicker'
import { ConfirmButton } from '../components/ConfirmButton'
import { savePhoto } from '../lib/photos'
import { todayLocal } from '../lib/dates'


/** Today if it falls inside the trip, otherwise the trip's first day. */
function defaultDate(trip: Trip): string {
  const today = todayLocal()
  if (today < trip.startDate) return trip.startDate
  if (trip.endDate && today > trip.endDate) return trip.startDate
  return today
}

/**
 * Quick add, built for one hand: photo first, dish name, tap a city chip,
 * tap stars, Save at the bottom. Everything else is optional below.
 */
export function StampForm({
  trip,
  stamp,
  initialCity,
  onClose,
}: {
  trip: Trip
  stamp?: FoodStamp
  initialCity?: TripCity
  onClose: () => void
}) {
  const tripCities = trip.cities ?? []
  const [dish, setDish] = useState(stamp?.dish ?? '')
  const [localName, setLocalName] = useState(stamp?.localName ?? '')
  const [restaurant, setRestaurant] = useState(stamp?.restaurant ?? '')
  const [city, setCity] = useState<TripCity | undefined>(
    stamp ? { city: stamp.city, country: stamp.country } : (initialCity ?? tripCities[0]),
  )
  const [otherOpen, setOtherOpen] = useState(false)
  const [otherCity, setOtherCity] = useState('')
  const [otherCountry, setOtherCountry] = useState(tripCities.at(-1)?.country ?? '')
  const [date, setDate] = useState(stamp?.date ?? defaultDate(trip))
  const [rating, setRating] = useState(stamp?.rating)
  const [note, setNote] = useState(stamp?.note ?? '')
  const [file, setFile] = useState<File>()
  const [photoRemoved, setPhotoRemoved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // A stamp's city may not be in the trip list any more (edited trip).
  const cityChoices = city && !tripCities.some((c) => sameCity(c, city)) ? [...tripCities, city] : tripCities

  const save = async () => {
    if (saving) return
    const chosen = otherOpen ? { city: otherCity.trim(), country: otherCountry.trim() } : city
    if (!dish.trim()) return setError('What did you eat? Add a dish name.')
    if (!chosen?.city || !chosen.country) return setError('Pick a city.')
    setError('')
    setSaving(true)
    try {
      let photoId = photoRemoved ? undefined : stamp?.photoId
      if (file) photoId = await savePhoto(file)
      // Drop the old photo if it was replaced or removed.
      if (stamp?.photoId && stamp.photoId !== photoId) await db.photos.delete(stamp.photoId)

      const data = {
        dish: dish.trim(),
        localName: localName.trim() || undefined,
        restaurant: restaurant.trim() || undefined,
        city: chosen.city,
        country: chosen.country,
        date,
        rating,
        note: note.trim() || undefined,
        photoId,
      }
      if (stamp) await updateFoodStamp(stamp.id, data)
      else await addFoodStamp({ ...data, tripId: trip.id })

      // A new city typed in "Other" joins the trip's list.
      if (!tripCities.some((c) => sameCity(c, chosen))) {
        await updateTrip(trip.id, { cities: [...tripCities, chosen] })
      }
      await setSetting(lastCityKey(trip.id), chosen)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? `Couldn't save: ${e.message}` : "Couldn't save the stamp.")
      setSaving(false)
    }
  }

  return (
    <Sheet
      title={stamp ? 'Edit stamp' : 'New food stamp'}
      onClose={onClose}
      footer={
        <Button className="wide" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : stamp ? 'Save stamp' : 'Add stamp'}
        </Button>
      }
    >
      <form className="form" onSubmit={(e) => { e.preventDefault(); save() }}>
        <PhotoPicker
          file={file}
          existingId={photoRemoved ? undefined : stamp?.photoId}
          onPick={(f) => { setFile(f); setPhotoRemoved(false) }}
          onClear={() => { setFile(undefined); setPhotoRemoved(true) }}
        />

        <label className="field">
          <span>Dish</span>
          <input value={dish} onChange={(e) => setDish(e.target.value)} placeholder="Pork soup with rice" enterKeyHint="done" autoComplete="off" />
        </label>

        <div className="field" role="group" aria-label="City">
          <span>City</span>
          <div className="chips">
            {cityChoices.map((c) => (
              <button
                key={`${c.city}|${c.country}`}
                type="button"
                className="chip big"
                aria-pressed={!otherOpen && !!city && sameCity(c, city)}
                onClick={() => { setCity(c); setOtherOpen(false) }}
              >
                {c.city}
              </button>
            ))}
            <button type="button" className="chip big" aria-pressed={otherOpen} onClick={() => setOtherOpen(true)}>
              + Other
            </button>
          </div>
          {otherOpen && (
            <div className="field-row">
              <input aria-label="Other city" placeholder="City" value={otherCity} onChange={(e) => setOtherCity(e.target.value)} />
              <input aria-label="Country" placeholder="Country" value={otherCountry} onChange={(e) => setOtherCountry(e.target.value)} />
            </div>
          )}
        </div>

        <div className="field">
          <span>Rating</span>
          <StarRating value={rating} onChange={setRating} />
        </div>

        <details className="more" open={!!stamp}>
          <summary>More details</summary>
          <label className="field">
            <span>Local-language name</span>
            <input value={localName} onChange={(e) => setLocalName(e.target.value)} placeholder="돼지국밥" lang="und" />
          </label>
          <label className="field">
            <span>Restaurant</span>
            <input value={restaurant} onChange={(e) => setRestaurant(e.target.value)} />
          </label>
          <label className="field">
            <span>Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="field">
            <span>Note</span>
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </details>

        {error && <p className="error" role="alert">{error}</p>}

        {stamp && (
          <div className="danger-zone">
            <ConfirmButton
              label="Delete stamp"
              confirmLabel="Tap again to delete"
              onConfirm={async () => { await deleteFoodStamp(stamp.id); onClose() }}
            />
          </div>
        )}
      </form>
    </Sheet>
  )
}
