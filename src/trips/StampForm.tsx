import { useState } from 'react'
import { db, type FoodStamp, type Trip, type TripCity } from '../db/schema'
import { addFoodStamp, deleteFoodStamp, setSetting, updateFoodStamp, updateTrip } from '../db/repo'
import { defaultDate, lastCityKey, sameCity } from './lastCity'
import { CityPicker } from '../components/CityPicker'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { StarRating } from '../components/StarRating'
import { PhotoPicker } from '../components/PhotoPicker'
import { savePhoto } from '../lib/photos'
import { ensureCountryColors, randomShape } from '../lib/countryColors'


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
  const [date, setDate] = useState(stamp?.date ?? defaultDate(trip))
  const [rating, setRating] = useState(stamp?.rating)
  const [note, setNote] = useState(stamp?.note ?? '')
  const [file, setFile] = useState<File>()
  const [photoRemoved, setPhotoRemoved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const save = async () => {
    if (saving) return
    const chosen = city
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
      else await addFoodStamp({ ...data, tripId: trip.id, stickerShape: randomShape() })

      // A new city typed in "Other" joins the trip's list.
      if (!tripCities.some((c) => sameCity(c, chosen))) {
        await updateTrip(trip.id, { cities: [...tripCities, chosen] })
      }
      await ensureCountryColors([chosen.country])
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

        <CityPicker tripCities={tripCities} value={city} onChange={setCity} />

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
            <button type="button" className="btn danger secondary" onClick={() => setConfirmDelete(true)}>
              Delete stamp
            </button>
          </div>
        )}
      </form>
      {confirmDelete && stamp && (
        <ConfirmDialog
          title="Delete this stamp?"
          message={`"${stamp.dish}"${stamp.photoId ? ' and its photo' : ''} will be removed from this phone.`}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            await deleteFoodStamp(stamp.id)
            onClose()
          }}
        />
      )}
    </Sheet>
  )
}
