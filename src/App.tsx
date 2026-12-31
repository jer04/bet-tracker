import { SettingsScreen } from './screens/SettingsScreen'
import { useStoreState } from './storage/storeContext'
import { routeHref, useRoute, type Route } from './ui/router'

const tabs: { route: Route; label: string }[] = [
  { route: { name: 'leaderboard' }, label: 'Leaderboard' },
  { route: { name: 'sessions' }, label: 'Sessions' },
  { route: { name: 'settings' }, label: 'Settings' },
]

function App() {
  const route = useRoute()
  const { load, saveError } = useStoreState()

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
      <main className="flex-1 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-28">
        {load.status === 'recovered' && (
          <p className="mb-4 rounded-lg bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
            Saved data couldn't be read, so the app started fresh. The old data was kept in browser
            storage under “{load.backupKey}”.
          </p>
        )}
        {saveError && (
          <p className="mb-4 rounded-lg bg-red-100 p-3 text-sm text-red-900 dark:bg-red-900/40 dark:text-red-200">
            Couldn't save to this browser: {saveError}. Your latest changes will be lost when you close the app.
          </p>
        )}

        {route.name === 'leaderboard' && <ComingSoon title="Leaderboard" step={7} />}
        {route.name === 'sessions' && <ComingSoon title="Sessions" step={6} />}
        {route.name === 'settings' && <SettingsScreen />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto flex max-w-xl">
          {tabs.map((tab) => {
            const active = tab.route.name === route.name
            return (
              <li key={tab.label} className="flex-1">
                <a
                  href={routeHref(tab.route)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex h-14 items-center justify-center text-sm font-medium ${
                    active ? 'text-accent' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}

function ComingSoon({ title, step }: { title: string; step: number }) {
  return (
    <>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-ink-muted">Coming in step {step}.</p>
    </>
  )
}

export default App
