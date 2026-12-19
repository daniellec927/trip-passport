import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { formatDate } from '../lib/dates'

export function TripsTab() {
  const trips = useLiveQuery(async () => {
    const all = await db.trips.orderBy('startDate').reverse().toArray()
    return all.filter((t) => !t.archived)
  })

  return (
    <main className="screen">
      <header className="screen-header">
        <h1>Trips</h1>
        <span className="hand">bon voyage</span>
      </header>

      {trips === undefined ? null : trips.length === 0 ? (
        <EmptyState title="No trips yet" hint="Your first trip will show up here." />
      ) : (
        <ul className="list">
          {trips.map((t) => (
            <li key={t.id}>
              <Card>
                <h2 style={{ fontSize: 22 }}>{t.title}</h2>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  {formatDate(t.startDate)}
                  {t.endDate ? ` – ${formatDate(t.endDate)}` : ''}
                  {t.people.length ? ` · with ${t.people.join(', ')}` : ''}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
