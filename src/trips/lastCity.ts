import type { Trip, TripCity } from '../db/schema'
import { getSetting } from '../db/repo'

export const sameCity = (a: TripCity, b: TripCity) => a.city === b.city && a.country === b.country

export const lastCityKey = (tripId: string) => `lastCity:${tripId}`

/** The city used for the previous stamp in this trip, so the next one is one tap less. */
export async function loadLastCity(trip: Trip): Promise<TripCity | undefined> {
  const last = await getSetting<TripCity | null>(lastCityKey(trip.id), null)
  return last && (trip.cities ?? []).some((c) => sameCity(c, last)) ? last : undefined
}
