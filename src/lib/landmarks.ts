import type { Trip } from '../db/schema'

/**
 * Simple landmark drawings for trip stamps: only straight lines, curves and circles,
 * in a 150 × 90 box, standing on the ground line around y = 60 (same as the V4 mockup).
 */
export type LandmarkKey =
  | 'bridge' | 'hanok' | 'castle' | 'torii' | 'tower' | 'pagoda'
  | 'lighthouse' | 'gate' | 'mountain' | 'skyline' | 'wheel'

/** dx moves the drawing left or right so it stays clear of the sun. */
type Landmark = { name: string; land: 'sea' | 'hills'; d: string; dx?: number }

const SEA = 'M0 60 Q20 54 40 60 T80 60 T120 60 T160 60 V90 H0 Z'
const HILLS = 'M0 58 L30 40 L60 52 L95 30 L130 48 L150 42 V90 H0 Z'
export const landPath = (l: Landmark['land']) => (l === 'sea' ? SEA : HILLS)

export const LANDMARKS: Record<LandmarkKey, Landmark> = {
  bridge: { name: 'Bridge', land: 'sea', d: 'M14 58 L14 30 L18 30 L18 58 Z M60 58 L60 30 L64 30 L64 58 Z M16 32 Q39 46 62 32 L62 35 Q39 49 16 35 Z' },
  hanok: { name: 'Hanok', land: 'hills', d: 'M38 60 L38 44 L92 44 L92 60 Z M28 46 Q65 26 102 46 L96 46 Q65 32 34 46 Z' },
  castle: { name: 'Castle', land: 'hills', d: 'M55 60 L55 38 L95 38 L95 60 Z M50 40 L75 24 L100 40 Z M66 24 L66 16 L84 16 L84 24 Z' },
  torii: { name: 'Torii', land: 'hills', d: 'M48 60 L52 30 L56 30 L56 60 Z M94 60 L94 30 L98 30 L102 60 Z M40 26 L110 26 L108 31 L42 31 Z M46 36 L104 36 L104 39 L46 39 Z' },
  tower: { name: 'Tower', land: 'hills', dx: -18, d: 'M72 60 L73.5 30 L76.5 30 L78 60 Z M66 30 L84 30 L81 37 L69 37 Z M73 30 L74 14 L76 14 L77 30 Z M74.5 14 L74.5 6 L75.5 6 L75.5 14 Z' },
  pagoda: { name: 'Pagoda', land: 'hills', dx: -10, d: 'M68 60 L68 50 L82 50 L82 60 Z M56 51 L94 51 L87 45 L63 45 Z M67 45 L67 40 L83 40 L83 45 Z M59 41 L91 41 L85 35 L65 35 Z M69 35 L69 30 L81 30 L81 35 Z M62 31 L88 31 L82 25 L68 25 Z M74 25 L74 15 L76 15 L76 25 Z' },
  lighthouse: { name: 'Lighthouse', land: 'sea', dx: -14, d: 'M66 60 L70 30 L80 30 L84 60 Z M68 30 L82 30 L82 27 L68 27 Z M71 27 L71 21 L79 21 L79 27 Z M69 21 L75 15 L81 21 Z' },
  gate: { name: 'Palace gate', land: 'hills', d: 'M44 60 L44 46 L106 46 L106 60 Z M66 60 L66 53 Q75 47 84 53 L84 60 Z M34 47 Q75 35 116 47 L110 47 Q75 39 40 47 Z M52 41 L98 41 L98 37 L52 37 Z M42 38 Q75 25 108 38 L102 38 Q75 30 48 38 Z' },
  mountain: { name: 'Mountain', land: 'hills', d: 'M28 60 L64 24 L70 30 L75 24 L80 30 L86 24 L122 60 Z M64 24 L75 13 L86 24 L80 30 L75 24 L70 30 Z' },
  skyline: { name: 'City', land: 'hills', dx: -16, d: 'M36 60 L36 40 L48 40 L48 60 Z M50 60 L50 28 L62 28 L62 60 Z M64 60 L64 36 L74 36 L74 60 Z M76 60 L76 22 L86 22 L86 60 Z M80 22 L81 14 L82 22 Z M88 60 L88 44 L100 44 L100 60 Z M102 60 L102 34 L112 34 L112 60 Z' },
  wheel: { name: 'Ferris wheel', land: 'sea', dx: -18, d: 'M75 12 A20 20 0 1 0 75.01 12 Z M75 15 A17 17 0 1 0 75.01 15 Z M74 15 L76 15 L76 49 L74 49 Z M58 31 L92 31 L92 33 L58 33 Z M73 32 L66 60 L69 60 L75 36 L81 60 L84 60 L77 32 Z' },
}

export const LANDMARK_KEYS = Object.keys(LANDMARKS) as LandmarkKey[]

/** Cities the app recognizes (English, Korean and Japanese names). */
const CITY_MARKS: [string[], LandmarkKey][] = [
  [['busan', '부산', 'haeundae', '해운대', 'gwangalli', '광안리', 'incheon', '인천'], 'bridge'],
  [['jeonju', '전주', 'gyeongju', '경주', 'andong', '안동'], 'hanok'],
  [['seoul', '서울', 'tokyo', '東京', '도쿄', 'fukuoka', '福岡', '후쿠오카'], 'tower'],
  [['osaka', '大阪', '오사카', 'nagoya', '名古屋', '나고야', 'himeji', '姫路', '히메지', 'kumamoto', '熊本'], 'castle'],
  [['kyoto', '京都', '교토', 'hiroshima', '広島', '히로시마', 'miyajima', '宮島'], 'torii'],
  [['nara', '奈良', '나라'], 'pagoda'],
  [['jeju', '제주', 'seogwipo', '서귀포', 'sapporo', '札幌', '삿포로', 'hakone', '箱根', '하코네'], 'mountain'],
  [['sokcho', '속초', 'gangneung', '강릉', 'yeosu', '여수', 'pohang', '포항'], 'lighthouse'],
  [['yokohama', '横浜', '요코하마'], 'wheel'],
]

/** The landmark for a city, or undefined if the app doesn't know it. */
export function cityLandmark(city: string): LandmarkKey | undefined {
  const c = city.trim().toLowerCase()
  if (!c) return undefined
  return CITY_MARKS.find(([names]) => names.some((n) => c.includes(n)))?.[1]
}

/** Your pick, else the first known city, else a steady choice from the trip's name. */
export function landmarkFor(trip: Pick<Trip, 'id' | 'cities' | 'landmark'>): LandmarkKey {
  if (trip.landmark && trip.landmark in LANDMARKS) return trip.landmark
  for (const c of trip.cities ?? []) {
    const k = cityLandmark(c.city)
    if (k) return k
  }
  let h = 0
  for (const ch of trip.id) h = (h * 31 + ch.charCodeAt(0)) | 0
  const fallback: LandmarkKey[] = ['mountain', 'skyline', 'pagoda', 'lighthouse', 'hanok']
  return fallback[Math.abs(h) % fallback.length]
}
