import { amountOrZero, type H2HDraft } from '../../domain/sessionDraft'
import { MoneyInput, Segmented } from '../../ui/controls'

export function H2HBetEditor({
  bet,
  participantIds,
  nameOf,
  onChange,
}: {
  bet: H2HDraft
  participantIds: string[]
  nameOf: (id: string) => string
  onChange: (bet: H2HDraft) => void
}) {
  if (participantIds.length < 2) {
    return <p className="text-sm text-ink-muted">Pick at least 2 players above for a head-to-head bet.</p>
  }

  const setPlayer = (slot: 0 | 1, id: string) => {
    const playerIds = [...bet.playerIds] as [string, string]
    playerIds[slot] = id
    onChange({ ...bet, playerIds, winnerId: playerIds.includes(bet.winnerId) ? bet.winnerId : '' })
  }
  const [a, b] = bet.playerIds
  const bothPicked = a && b && a !== b

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <PlayerSelect label="First player" value={a} options={participantIds.filter((id) => id !== b)} nameOf={nameOf} onChange={(id) => setPlayer(0, id)} />
        <span className="text-sm text-ink-muted">vs</span>
        <PlayerSelect label="Second player" value={b} options={participantIds.filter((id) => id !== a)} nameOf={nameOf} onChange={(id) => setPlayer(1, id)} />
      </div>

      {bothPicked && (
        <div className="flex items-center gap-3">
          <span className="text-sm">Winner</span>
          <Segmented
            label="Winner"
            value={bet.winnerId}
            onChange={(winnerId) => onChange({ ...bet, winnerId })}
            options={[
              { value: a, label: nameOf(a) },
              { value: b, label: nameOf(b) },
            ]}
          />
        </div>
      )}

      <label className="flex items-center gap-3">
        <span className="text-sm">Loser pays</span>
        <MoneyInput
          className="w-28"
          aria-label="Loser pays"
          value={bet.amountText}
          invalid={amountOrZero(bet.amountText) === null}
          onChange={(amountText) => onChange({ ...bet, amountText })}
        />
      </label>
    </div>
  )
}

function PlayerSelect({
  label,
  value,
  options,
  nameOf,
  onChange,
}: {
  label: string
  value: string
  options: string[]
  nameOf: (id: string) => string
  onChange: (id: string) => void
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-10 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 text-base text-ink focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none"
    >
      <option value="">Pick…</option>
      {options.map((id) => (
        <option key={id} value={id}>
          {nameOf(id)}
        </option>
      ))}
    </select>
  )
}
