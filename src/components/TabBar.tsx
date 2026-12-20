import type { ReactElement } from 'react'

export type TabId = 'trips' | 'passport' | 'settings'

const TABS: { id: TabId; label: string; icon: ReactElement }[] = [
  {
    id: 'trips',
    label: 'Trips',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 6h11l5 3v9H4z" strokeLinejoin="round" />
        <path d="M8 6V4h6v2M4 12h16" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'passport',
    label: 'Passport',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <circle cx="12" cy="10" r="3.2" />
        <path d="M9 16h6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path
          d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
]

export function TabBar({ active, onChange, settingsDot }: { active: TabId; onChange: (t: TabId) => void; settingsDot?: boolean }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-current={active === t.id ? 'page' : undefined}
          onClick={() => onChange(t.id)}
        >
          <span className="tab-icon">
            {t.icon}
            {t.id === 'settings' && settingsDot && <span className="tab-dot" />}
          </span>
          <span>
            {t.label}
            {t.id === 'settings' && settingsDot && <span className="sr-only"> (backup reminder)</span>}
          </span>
        </button>
      ))}
    </nav>
  )
}
