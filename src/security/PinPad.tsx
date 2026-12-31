import { useEffect, useState, type ReactNode } from 'react'

/**
 * Four dots and a phone-style number pad. Calls onComplete with the 4 digits;
 * if that returns an error message, the dots shake, clear and show it.
 * Physical keyboards work too (digits and Backspace).
 */
export function PinPad({
  title,
  subtitle,
  onComplete,
  footer,
}: {
  title: string
  subtitle?: string
  onComplete: (pin: string) => Promise<string | null> | string | null
  footer?: ReactNode
}) {
  const [digits, setDigits] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [shake, setShake] = useState(0)
  const [busy, setBusy] = useState(false)

  const press = (d: string) => {
    if (busy || digits.length >= 4) return
    setError(null)
    const next = digits + d
    setDigits(next)
    if (next.length === 4) {
      setBusy(true)
      void Promise.resolve(onComplete(next)).then((problem) => {
        setBusy(false)
        if (problem) {
          setError(problem)
          setShake((n) => n + 1)
          setDigits('')
        }
      })
    }
  }
  const back = () => !busy && setDigits((d) => d.slice(0, -1))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="flex flex-col items-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      {subtitle && <p className="mt-1 text-center text-sm text-ink-muted">{subtitle}</p>}

      <div key={shake} className={`mt-6 flex gap-4 ${shake ? 'animate-shake' : ''}`} aria-label={`${digits.length} of 4 digits entered`} role="status">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`size-3.5 rounded-full border-2 ${i < digits.length ? 'border-accent bg-accent' : 'border-ink-muted'}`}
          />
        ))}
      </div>
      <p role="alert" className="mt-3 h-5 text-sm text-red-600 dark:text-red-400">
        {error}
      </p>

      <div className="mt-4 grid grid-cols-3 gap-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <Key key={d} onPress={() => press(d)} label={d} />
        ))}
        <span />
        <Key onPress={() => press('0')} label="0" />
        <button
          type="button"
          onClick={back}
          aria-label="Delete last digit"
          className="flex size-18 items-center justify-center rounded-full text-ink-muted hover:text-ink active:bg-surface-muted"
        >
          ⌫
        </button>
      </div>

      {footer && <div className="mt-6">{footer}</div>}
    </div>
  )
}

function Key({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      className="flex size-18 items-center justify-center rounded-full bg-surface-muted text-2xl font-medium tabular-nums text-ink active:bg-line"
    >
      {label}
    </button>
  )
}
