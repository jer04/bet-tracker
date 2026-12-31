import { useStoreState } from './storage/storeContext'

/** Temporary screen: shows that data loads and saves. Replaced by real screens in later steps. */
function App() {
  const { data, load, saveError } = useStoreState()

  return (
    <main className="min-h-dvh bg-white p-6 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <h1 className="text-2xl font-semibold text-green-600 dark:text-green-500">Bet Tracker</h1>

      {load.status === 'recovered' && (
        <p className="mt-4 rounded bg-amber-100 p-3 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
          Saved data couldn't be read, so the app started fresh. The old data was kept in browser
          storage under “{load.backupKey}”.
        </p>
      )}
      {saveError && (
        <p className="mt-4 rounded bg-red-100 p-3 text-red-900 dark:bg-red-900/40 dark:text-red-200">
          Couldn't save to this browser: {saveError}
        </p>
      )}

      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-zinc-500">Activities</dt>
        <dd>{data.activities.map((a) => a.name).join(', ')}</dd>
        <dt className="text-zinc-500">Bet labels</dt>
        <dd>{data.betLabels.join(', ')}</dd>
        <dt className="text-zinc-500">People</dt>
        <dd>{data.people.length}</dd>
        <dt className="text-zinc-500">Sessions</dt>
        <dd>{data.sessions.length}</dd>
      </dl>
    </main>
  )
}

export default App
