import { useEffect, useState } from 'react'
import { Card } from '../components/ui/Card'

export function SettingsTab() {
  const [persisted, setPersisted] = useState<boolean | null>(null)

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null))
  }, [])

  return (
    <main className="screen">
      <header className="screen-header">
        <h1>Settings</h1>
      </header>
      <Card>
        <h2 style={{ fontSize: 20 }}>Your data</h2>
        <p className="muted" style={{ margin: '6px 0 0' }}>
          Everything is saved only on this phone. There's no account and nothing is uploaded.
        </p>
        {persisted !== null && (
          <p className="muted" style={{ margin: '6px 0 0' }}>
            Protected storage: {persisted ? 'on' : 'off (add the app to your home screen)'}
          </p>
        )}
      </Card>
    </main>
  )
}
