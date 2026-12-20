import { useEffect, useState } from 'react'
import { TabBar, type TabId } from './components/TabBar'
import { TripsTab } from './tabs/TripsTab'
import { PassportTab } from './tabs/PassportTab'
import { SettingsTab } from './tabs/SettingsTab'
import { useBackupStatus } from './lib/backupStatus'

const TAB_IDS: TabId[] = ['trips', 'passport', 'settings']

type TripView = 'scrapbook'
type Route = { tab: TabId; tripId?: string; view?: TripView }

/** Routes live in the hash: #trips, #trips/<tripId>, #trips/<tripId>/scrapbook, #passport, #settings */
function readHash(): Route {
  const [tab, id, view] = location.hash.replace('#', '').split('/')
  if (!TAB_IDS.includes(tab as TabId)) return { tab: 'trips' }
  if (tab !== 'trips' || !id) return { tab: tab as TabId }
  return { tab: 'trips', tripId: id, view: view === 'scrapbook' ? 'scrapbook' : undefined }
}

export default function App() {
  const [route, setRoute] = useState(readHash)
  const backup = useBackupStatus()

  useEffect(() => {
    const onHash = () => setRoute(readHash())
    window.addEventListener('hashchange', onHash)
    window.addEventListener('popstate', onHash)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('popstate', onHash)
    }
  }, [])

  const navigate = (tab: TabId, tripId?: string, view?: TripView) => {
    const hash = tripId ? `#${tab}/${tripId}${view ? `/${view}` : ''}` : `#${tab}`
    // Opening a trip adds history so the iOS back swipe works; switching tabs doesn't.
    if (tripId) history.pushState(null, '', hash)
    else history.replaceState(null, '', hash)
    setRoute({ tab, tripId, view })
    window.scrollTo(0, 0)
  }

  return (
    <div className="app">
      {route.tab === 'trips' && (
        <TripsTab tripId={route.tripId} view={route.view} openTrip={(id, view) => navigate('trips', id, view)} />
      )}
      {route.tab === 'passport' && <PassportTab />}
      {route.tab === 'settings' && <SettingsTab />}
      <TabBar active={route.tab} onChange={(t) => navigate(t)} settingsDot={backup?.overdue} />
    </div>
  )
}
