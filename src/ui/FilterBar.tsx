import type { DateRange } from '../domain/stats'
import { useStoreState } from '../storage/storeContext'
import { Chip, TextInput } from './controls'
import { setFilter, useFilter } from './filters'

const ranges: { kind: DateRange['kind']; label: string }[] = [
  { kind: 'all', label: 'All time' },
  { kind: 'thisYear', label: 'This year' },
  { kind: 'last12Months', label: 'Last 12 months' },
  { kind: 'custom', label: 'Custom' },
]

/** Activity and date-range chips. Shared by Sessions and Leaderboard. */
export function FilterBar() {
  const { data } = useStoreState()
  const filter = useFilter()
  // Removed activities still appear if past sessions use them.
  const used = new Set(data.sessions.map((s) => s.activityId))
  const activities = data.activities.filter((a) => !a.removedAt || used.has(a.id))

  const setRange = (kind: DateRange['kind']) =>
    setFilter({ ...filter, range: kind === 'custom' ? { kind, from: '', to: '' } : { kind } })

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Activity filter">
        <Chip selected={!filter.activityId} onToggle={() => setFilter({ ...filter, activityId: undefined })}>
          All
        </Chip>
        {activities.map((a) => (
          <Chip
            key={a.id}
            selected={filter.activityId === a.id}
            onToggle={() => setFilter({ ...filter, activityId: filter.activityId === a.id ? undefined : a.id })}
          >
            <span className="whitespace-nowrap">{a.name}</span>
          </Chip>
        ))}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Date filter">
        {ranges.map((r) => (
          <Chip key={r.kind} selected={filter.range.kind === r.kind} onToggle={() => setRange(r.kind)}>
            <span className="whitespace-nowrap">{r.label}</span>
          </Chip>
        ))}
      </div>

      {filter.range.kind === 'custom' && (
        <div className="flex items-center gap-2">
          <TextInput
            type="date"
            aria-label="From"
            value={filter.range.from ?? ''}
            onChange={(e) => setFilter({ ...filter, range: { ...filter.range, kind: 'custom', from: e.target.value } })}
          />
          <span className="text-sm text-ink-muted">to</span>
          <TextInput
            type="date"
            aria-label="To"
            value={filter.range.to ?? ''}
            onChange={(e) => setFilter({ ...filter, range: { ...filter.range, kind: 'custom', to: e.target.value } })}
          />
        </div>
      )}
    </div>
  )
}
