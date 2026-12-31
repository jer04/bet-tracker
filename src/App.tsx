import { EditSessionScreen } from './screens/EditSessionScreen'
import { LeaderboardScreen } from './screens/LeaderboardScreen'
import { NewSessionScreen } from './screens/NewSessionScreen'
import { SessionsScreen } from './screens/SessionsScreen'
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
  // The session form has its own Save bar, so the tabs step aside.
  const showTabs = route.name !== 'newSession' && route.name !== 'editSession'
  const showNewButton = route.name === 'leaderboard' || route.name === 'sessions'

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

        {route.name === 'leaderboard' && <LeaderboardScreen />}
        {route.name === 'person' && <PersonPlaceholder id={route.id} />}
        {route.name === 'sessions' && <SessionsScreen />}
        {route.name === 'settings' && <SettingsScreen />}
        {route.name === 'newSession' && <NewSessionScreen />}
        {route.name === 'editSession' && <EditSessionScreen key={route.id} id={route.id} />}
      </main>

      {showNewButton && (
        <a
          href={routeHref({ name: 'newSession' })}
          className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 inline-flex h-12 items-center gap-1 rounded-full bg-accent px-5 font-medium text-white shadow-lg hover:bg-accent-strong sm:right-[max(1rem,calc(50vw-17rem))]"
        >
          <span aria-hidden="true" className="text-xl leading-none">+</span> New session
        </a>
      )}

      {showTabs && (
        <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <ul className="mx-auto flex max-w-xl">
            {tabs.map((tab) => {
              // A person's page belongs to the Leaderboard tab.
              const current = route.name === 'person' ? 'leaderboard' : route.name
              const active = tab.route.name === current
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
      )}
    </div>
  )
}

/** Temporary until step 8. */
function PersonPlaceholder({ id }: { id: string }) {
  const { data } = useStoreState()
  const name = data.people.find((p) => p.id === id)?.name ?? 'Unknown'
  return (
    <>
      <a href={routeHref({ name: 'leaderboard' })} className="text-sm font-medium text-accent">
        ‹ Leaderboard
      </a>
      <h1 className="mt-2 text-2xl font-semibold">{name}</h1>
      <p className="mt-2 text-ink-muted">Their detail page is coming in step 8.</p>
    </>
  )
}

export default App
