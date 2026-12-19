import { useEffect, useState } from 'react'
import { TabBar, type TabId } from './components/TabBar'
import { TripsTab } from './tabs/TripsTab'
import { PassportTab } from './tabs/PassportTab'
import { SettingsTab } from './tabs/SettingsTab'

const TAB_IDS: TabId[] = ['trips', 'passport', 'settings']

/** Routes live in the hash: #trips, #trips/<tripId>, #passport, #settings */
function readHash(): { tab: TabId; tripId?: string } {
  const [tab, id] = location.hash.replace('#', '').split('/')
  if (!TAB_IDS.includes(tab as TabId)) return { tab: 'trips' }
  return { tab: tab as TabId, tripId: tab === 'trips' ? id || undefined : undefined }
}

export default function App() {
  const [route, setRoute] = useState(readHash)

  useEffect(() => {
    const onHash = () => setRoute(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = (tab: TabId, tripId?: string) => {
    const hash = tripId ? `#${tab}/${tripId}` : `#${tab}`
    // Opening a trip adds history so the iOS back swipe works; switching tabs doesn't.
    if (tripId) history.pushState(null, '', hash)
    else history.replaceState(null, '', hash)
    setRoute({ tab, tripId })
    window.scrollTo(0, 0)
  }

  return (
    <div className="app">
      {route.tab === 'trips' && <TripsTab tripId={route.tripId} openTrip={(id) => navigate('trips', id)} />}
      {route.tab === 'passport' && <PassportTab />}
      {route.tab === 'settings' && <SettingsTab />}
      <TabBar active={route.tab} onChange={(t) => navigate(t)} />
    </div>
  )
}
