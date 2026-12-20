import type { Trip, TripCity } from '../db/schema'
import { getSetting } from '../db/repo'
import { todayLocal } from '../lib/dates'

export const sameCity = (a: TripCity, b: TripCity) => a.city === b.city && a.country === b.country

export const lastCityKey = (tripId: string) => `lastCity:${tripId}`

/** The city used for the previous stamp in this trip, so the next one is one tap less. */
export async function loadLastCity(trip: Trip): Promise<TripCity | undefined> {
  const last = await getSetting<TripCity | null>(lastCityKey(trip.id), null)
  return last && (trip.cities ?? []).some((c) => sameCity(c, last)) ? last : undefined
}

/** Today if it falls inside the trip, otherwise the trip's first day. */
export function defaultDate(trip: Trip): string {
  const today = todayLocal()
  if (today < trip.startDate) return trip.startDate
  if (trip.endDate && today > trip.endDate) return trip.startDate
  return today
}
