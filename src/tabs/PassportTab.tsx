import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { EmptyState } from '../components/ui/EmptyState'

export function PassportTab() {
  const count = useLiveQuery(() => db.foodStamps.count())

  return (
    <main className="screen">
      <header className="screen-header">
        <h1>Passport</h1>
        <span className="hand">{count ? `${count} stamps` : ''}</span>
      </header>
      {count === 0 && (
        <EmptyState title="No stamps yet" hint="Food stamps you collect will be grouped here by country and city." />
      )}
    </main>
  )
}
