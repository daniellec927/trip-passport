import { useEffect, useState } from 'react'
import { TabBar, type TabId } from './components/TabBar'
import { TripsTab } from './tabs/TripsTab'
import { PassportTab } from './tabs/PassportTab'
import { SettingsTab } from './tabs/SettingsTab'

const TAB_IDS: TabId[] = ['trips', 'passport', 'settings']

function tabFromHash(): TabId {
  const h = location.hash.replace('#', '') as TabId
  return TAB_IDS.includes(h) ? h : 'trips'
}

export default function App() {
  const [tab, setTab] = useState<TabId>(tabFromHash)

  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (t: TabId) => {
    history.replaceState(null, '', `#${t}`)
    setTab(t)
    window.scrollTo(0, 0)
  }

  return (
    <div className="app">
      {tab === 'trips' && <TripsTab />}
      {tab === 'passport' && <PassportTab />}
      {tab === 'settings' && <SettingsTab />}
      <TabBar active={tab} onChange={go} />
    </div>
  )
}
