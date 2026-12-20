import { useState } from 'react'
import { db, type LogEntry, type Trip, type TripCity } from '../db/schema'
import { addEntry, deleteEntry, setSetting, updateEntry, updateTrip } from '../db/repo'
import { defaultDate, lastCityKey, sameCity } from './lastCity'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { PhotoPicker } from '../components/PhotoPicker'
import { CityPicker } from '../components/CityPicker'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { savePhoto } from '../lib/photos'
import { ensureCountryColors } from '../lib/countryColors'

/** A regular scrapbook entry: photo, place name, city, date, note. */
export function EntryForm({
  trip,
  entry,
  initialCity,
  initialDate,
  onClose,
}: {
  trip: Trip
  entry?: LogEntry
  initialCity?: TripCity
  initialDate?: string
  onClose: () => void
}) {
  const tripCities = trip.cities ?? []
  const existingPhotoId = entry?.photoIds[0]
  const [placeName, setPlaceName] = useState(entry?.placeName ?? '')
  const [city, setCity] = useState<TripCity | undefined>(
    entry ? { city: entry.city, country: entry.country } : (initialCity ?? tripCities[0]),
  )
  const [date, setDate] = useState(entry?.date ?? initialDate ?? defaultDate(trip))
  const [note, setNote] = useState(entry?.note ?? '')
  const [file, setFile] = useState<File>()
  const [photoRemoved, setPhotoRemoved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const save = async () => {
    if (saving) return
    const hasPhoto = !!file || (!!existingPhotoId && !photoRemoved)
    if (!placeName.trim() && !note.trim() && !hasPhoto) return setError('Add a photo, a place or a note.')
    if (!city?.city || !city.country) return setError('Pick a city.')
    setError('')
    setSaving(true)
    try {
      let photoId = photoRemoved ? undefined : existingPhotoId
      if (file) photoId = await savePhoto(file)
      if (existingPhotoId && existingPhotoId !== photoId) await db.photos.delete(existingPhotoId)

      const data = {
        placeName: placeName.trim() || undefined,
        city: city.city,
        country: city.country,
        date,
        note: note.trim(),
        // Keep any extra photos a future multi-photo entry might have.
        photoIds: [...(photoId ? [photoId] : []), ...(entry?.photoIds.slice(1) ?? [])],
      }
      if (entry) await updateEntry(entry.id, data)
      else await addEntry({ ...data, tripId: trip.id })

      if (!tripCities.some((c) => sameCity(c, city))) {
        await updateTrip(trip.id, { cities: [...tripCities, city] })
      }
      await ensureCountryColors([city.country])
      await setSetting(lastCityKey(trip.id), city)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? `Couldn't save: ${e.message}` : "Couldn't save the entry.")
      setSaving(false)
    }
  }

  return (
    <Sheet
      title={entry ? 'Edit entry' : 'New entry'}
      onClose={onClose}
      footer={
        <Button className="wide" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : entry ? 'Save entry' : 'Add entry'}
        </Button>
      }
    >
      <form className="form" onSubmit={(e) => { e.preventDefault(); save() }}>
        <PhotoPicker
          file={file}
          existingId={photoRemoved ? undefined : existingPhotoId}
          onPick={(f) => { setFile(f); setPhotoRemoved(false) }}
          onClear={() => { setFile(undefined); setPhotoRemoved(true) }}
        />

        <label className="field">
          <span>Place</span>
          <input value={placeName} onChange={(e) => setPlaceName(e.target.value)} placeholder="Haeundae Beach" enterKeyHint="done" autoComplete="off" />
        </label>

        <CityPicker tripCities={tripCities} value={city} onChange={setCity} />

        <label className="field">
          <span>Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>

        <label className="field">
          <span>Note</span>
          <textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What happened here?" />
        </label>

        {error && <p className="error" role="alert">{error}</p>}

        {entry && (
          <div className="danger-zone">
            <button type="button" className="btn danger secondary" onClick={() => setConfirmDelete(true)}>
              Delete entry
            </button>
          </div>
        )}
      </form>
      {confirmDelete && entry && (
        <ConfirmDialog
          title="Delete this entry?"
          message={`${entry.placeName ? `"${entry.placeName}"` : 'This entry'}${entry.photoIds.length ? ' and its photo' : ''} will be removed from this phone.`}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            await deleteEntry(entry.id)
            onClose()
          }}
        />
      )}
    </Sheet>
  )
}
