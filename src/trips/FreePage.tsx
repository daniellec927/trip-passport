import { useEffect, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Placement } from '../db/schema'
import { collageLayout, savePlacements, seeded } from '../lib/layout'

export type FreeItem = { itemKey: string; kind: string; h: number; label: string; node: ReactNode }

type Touch = { x: number; y: number }
type Gesture = { start: Placement; pts: Map<number, Touch>; startPts: Map<number, Touch> }

const center = (pts: Touch[]) => ({ x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length })
const spread = (a: Touch, b: Touch) => Math.hypot(b.x - a.x, b.y - a.y)
const angle = (a: Touch, b: Touch) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/**
 * A day page where everything sits where it was put. Positions are saved per day.
 * In Arrange mode: drag to move, twist with two fingers to rotate, pinch to resize.
 * The buttons under the page do the same for the selected item without gestures.
 */
export function FreePage({ tripId, date, items, arrange, shuffleSignal }: {
  tripId: string
  date: string
  items: FreeItem[]
  arrange: boolean
  shuffleSignal: number
}) {
  const saved = useLiveQuery(() => db.placements.where('[tripId+date]').equals([tripId, date]).toArray(), [tripId, date])
  const [live, setLive] = useState<Record<string, Placement>>({})
  const [selected, setSelected] = useState<string>()
  const pageRef = useRef<HTMLDivElement>(null)
  const gestures = useRef(new Map<string, Gesture>())

  const byKey = new Map((saved ?? []).map((p) => [p.itemKey, p]))
  const keys = items.map((i) => i.itemKey).join(',')

  // Anything without a spot yet gets one: a tidy collage for a fresh page,
  // or below what's already there for items added later.
  useEffect(() => {
    if (!saved) return
    const missing = items.filter((i) => !byKey.has(i.itemKey))
    if (!missing.length) return
    const placedHere = saved.filter((p) => items.some((i) => i.itemKey === p.itemKey))
    const startY = placedHere.length ? Math.max(...placedHere.map((p) => p.y)) + 0.3 : 0.08
    const z0 = Math.max(0, ...saved.map((p) => p.z)) + 1
    savePlacements(collageLayout(tripId, date, missing.map((i) => ({ itemKey: i.itemKey, h: i.h })), seeded(tripId + date + keys), startY, z0))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, keys, tripId, date])

  // Shuffle: scatter everything again in a new random order.
  useEffect(() => {
    if (!shuffleSignal) return
    const order = [...items].sort(() => Math.random() - 0.5)
    savePlacements(collageLayout(tripId, date, order.map((i) => ({ itemKey: i.itemKey, h: i.h }))))
    setLive({})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shuffleSignal])

  useEffect(() => {
    if (!arrange) setSelected(undefined)
  }, [arrange])

  const placementOf = (key: string) => live[key] ?? byKey.get(key)
  const width = () => pageRef.current?.clientWidth || 360
  const topZ = () => Math.max(0, ...(saved ?? []).map((p) => p.z), ...Object.values(live).map((p) => p.z))

  const commit = (p: Placement) => {
    savePlacements([p]).then(() => setLive((l) => {
      const { [p.itemKey]: _, ...rest } = l
      return rest
    }))
  }

  const onDown = (key: string) => (e: RPointerEvent<HTMLDivElement>) => {
    const p = placementOf(key)
    if (!p) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setSelected(key)
    const g = gestures.current.get(key) ?? { start: p, pts: new Map(), startPts: new Map() }
    g.pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    // Restart from where the item is now each time a finger is added or lifted.
    const lifted = { ...p, z: p.z < topZ() ? topZ() + 1 : p.z }
    g.start = lifted
    g.startPts = new Map(g.pts)
    gestures.current.set(key, g)
    setLive((l) => ({ ...l, [key]: lifted }))
  }

  const onMove = (key: string) => (e: RPointerEvent<HTMLDivElement>) => {
    const g = gestures.current.get(key)
    if (!g || !g.pts.has(e.pointerId)) return
    g.pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const W = width()
    const ids = [...g.startPts.keys()].filter((id) => g.pts.has(id))
    const now = ids.map((id) => g.pts.get(id)!)
    const before = ids.map((id) => g.startPts.get(id)!)
    const c0 = center(before)
    const c1 = center(now)
    let { rot, scale } = g.start
    if (ids.length >= 2) {
      scale = clamp(g.start.scale * (spread(now[0], now[1]) / Math.max(1, spread(before[0], before[1]))), 0.4, 2.5)
      rot = g.start.rot + angle(now[0], now[1]) - angle(before[0], before[1])
    }
    const next: Placement = {
      ...g.start,
      x: clamp(g.start.x + (c1.x - c0.x) / W, 0.02, 0.98),
      y: Math.max(0.03, g.start.y + (c1.y - c0.y) / W),
      rot,
      scale,
    }
    setLive((l) => ({ ...l, [key]: next }))
  }

  const onUp = (key: string) => (e: RPointerEvent<HTMLDivElement>) => {
    const g = gestures.current.get(key)
    if (!g) return
    g.pts.delete(e.pointerId)
    const p = placementOf(key)
    if (!p) return
    if (g.pts.size === 0) {
      gestures.current.delete(key)
      commit(p)
    } else {
      g.start = p
      g.startPts = new Map(g.pts)
    }
  }

  const nudge = (change: (p: Placement) => Partial<Placement>) => {
    if (!selected) return
    const p = placementOf(selected)
    if (p) commit({ ...p, ...change(p) })
  }

  // The page grows to fit whatever is lowest.
  const all = items.map((i) => ({ i, p: placementOf(i.itemKey) }))
  const height = Math.max(1.2, ...all.map(({ i, p }) => (p ? p.y + (i.h / 2) * p.scale + 0.12 : 0)))
  const selItem = items.find((i) => i.itemKey === selected)

  return (
    <div className="free-wrap">
      <div
        ref={pageRef}
        className={`free-page${arrange ? ' arranging' : ''}`}
        data-ready={!!saved && all.every(({ p }) => !!p)}
        style={{ height: `calc(${height.toFixed(3)} * 100cqw)` }}>
        {all.map(({ i, p }) =>
          p ? (
            <div
              key={i.itemKey}
              className={`free-item kind-${i.kind}${selected === i.itemKey ? ' selected' : ''}`}
              data-key={i.itemKey}
              style={{
                left: `${(p.x * 100).toFixed(2)}%`,
                top: `calc(${p.y.toFixed(4)} * 100cqw)`,
                zIndex: p.z,
                transform: `translate(-50%, -50%) rotate(${p.rot.toFixed(1)}deg) scale(${p.scale.toFixed(3)})`,
              }}
            >
              {i.node}
              {arrange && (
                <div
                  className="free-grip"
                  role="button"
                  tabIndex={0}
                  aria-label={`Select ${i.label}`}
                  aria-pressed={selected === i.itemKey}
                  onPointerDown={onDown(i.itemKey)}
                  onPointerMove={onMove(i.itemKey)}
                  onPointerUp={onUp(i.itemKey)}
                  onPointerCancel={onUp(i.itemKey)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSelected(i.itemKey)}
                />
              )}
            </div>
          ) : null,
        )}
      </div>

      {arrange && (
        <div className="arrange-tools" role="toolbar" aria-label={selItem ? `Adjust ${selItem.label}` : 'Adjust'}>
          {selItem ? (
            <>
              <button type="button" aria-label="Rotate left" onClick={() => nudge((p) => ({ rot: p.rot - 10 }))}>↺</button>
              <button type="button" aria-label="Rotate right" onClick={() => nudge((p) => ({ rot: p.rot + 10 }))}>↻</button>
              <button type="button" aria-label="Smaller" onClick={() => nudge((p) => ({ scale: clamp(p.scale - 0.1, 0.4, 2.5) }))}>−</button>
              <button type="button" aria-label="Bigger" onClick={() => nudge((p) => ({ scale: clamp(p.scale + 0.1, 0.4, 2.5) }))}>+</button>
              <button type="button" onClick={() => nudge(() => ({ z: topZ() + 1 }))}>To front</button>
            </>
          ) : (
            <p className="muted small">Drag to move. Use two fingers to twist and pinch, or tap one and use these buttons.</p>
          )}
        </div>
      )}
    </div>
  )
}
