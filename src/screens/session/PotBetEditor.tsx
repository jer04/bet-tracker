import type { ReactNode } from 'react'
import { formatCents } from '../../domain/money'
import {
  addToPot,
  amountOrZero,
  potDraftTotals,
  removeFromPot,
  setBuyIn,
  setEntryIn,
  setEntryOut,
  toggleWinner,
  type PotDraft,
} from '../../domain/sessionDraft'
import { Chip, MoneyInput } from '../../ui/controls'

export function PotBetEditor({
  bet,
  participantIds,
  nameOf,
  onChange,
}: {
  bet: PotDraft
  participantIds: string[]
  nameOf: (id: string) => string
  onChange: (bet: PotDraft) => void
}) {
  const left = participantIds.filter((id) => !bet.entries.some((e) => e.personId === id))
  const { totalIn, totalOut } = potDraftTotals(bet)

  if (participantIds.length === 0) {
    return <p className="text-sm text-ink-muted">Pick players above to fill in this bet.</p>
  }

  return (
    <>
      <label className="flex items-center gap-3">
        <span className="text-sm">Everyone in for</span>
        <MoneyInput
          className="w-28"
          aria-label="Everyone in for"
          value={bet.buyInText}
          invalid={amountOrZero(bet.buyInText) === null}
          onChange={(text) => onChange(setBuyIn(bet, text))}
        />
      </label>

      <table className="mt-3 w-full table-fixed border-separate border-spacing-y-1.5 text-sm">
        <thead>
          <tr className="text-xs text-ink-muted">
            <th className="text-left font-medium">Player</th>
            <th className="w-[5.5rem] pr-2 text-right font-medium">In ($)</th>
            <th className="w-[5.5rem] pr-2 text-right font-medium">Out ($)</th>
            <th className="w-10 text-center font-medium">Won</th>
            <th className="w-8">
              <span className="sr-only">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {bet.entries.map((e) => {
            const name = nameOf(e.personId)
            const won = bet.winnerIds.includes(e.personId)
            return (
              <tr key={e.personId}>
                <td className="truncate pr-1 font-medium">{name}</td>
                <td className="pl-1">
                  <MoneyInput
                    aria-label={`${name} In`}
                    dollarSign={false}
                    value={e.inText}
                    invalid={amountOrZero(e.inText) === null}
                    onChange={(text) => onChange(setEntryIn(bet, e.personId, text))}
                  />
                </td>
                <td className="pl-1">
                  <MoneyInput
                    aria-label={`${name} Out`}
                    dollarSign={false}
                    value={e.outText}
                    invalid={amountOrZero(e.outText) === null}
                    onChange={(text) => onChange(setEntryOut(bet, e.personId, text))}
                  />
                </td>
                <td className="text-center">
                  <button
                    type="button"
                    aria-pressed={won}
                    aria-label={`${name} won`}
                    onClick={() => onChange(toggleWinner(bet, e.personId))}
                    className={`inline-flex size-9 items-center justify-center rounded-full border ${
                      won ? 'border-accent bg-accent text-white' : 'border-line text-ink-muted hover:text-ink'
                    }`}
                  >
                    <TrophyIcon />
                  </button>
                </td>
                <td className="text-center">
                  <button
                    type="button"
                    aria-label={`Remove ${name} from this bet`}
                    onClick={() => onChange(removeFromPot(bet, e.personId))}
                    className="inline-flex size-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <BalanceLine totalIn={totalIn} totalOut={totalOut} />

      {left.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-ink-muted">Not in this bet:</span>
          {left.map((id) => (
            <Chip key={id} selected={false} onToggle={() => onChange(addToPot(bet, id))}>
              + {nameOf(id)}
            </Chip>
          ))}
        </div>
      )}
    </>
  )
}

/** "In $60 · Out $40 · $20.00 left to hand out", or a check mark once it balances. */
function BalanceLine({ totalIn, totalOut }: { totalIn: number; totalOut: number }) {
  const diff = totalIn - totalOut
  let status: ReactNode
  if (totalIn === 0) status = <span className="text-ink-muted">Nothing in yet</span>
  else if (diff === 0) status = <span className="font-medium text-accent">Balanced ✓</span>
  else if (diff > 0)
    status = <span className="font-medium text-amber-700 dark:text-amber-400">{formatCents(diff)} left to hand out</span>
  else status = <span className="font-medium text-red-600 dark:text-red-400">{formatCents(-diff)} too much out</span>

  return (
    <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm tabular-nums" aria-live="polite">
      <span className="text-ink-muted">
        In {formatCents(totalIn)} · Out {formatCents(totalOut)}
      </span>
      {status}
    </p>
  )
}

function TrophyIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
    </svg>
  )
}
