import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'

/** Small shared building blocks so every screen looks and behaves the same. */

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost'

const buttonStyles: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-white hover:bg-accent-strong disabled:opacity-40',
  secondary:
    'border border-line bg-surface text-ink hover:bg-surface-muted disabled:opacity-40',
  danger: 'border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950',
  ghost: 'text-ink-muted hover:bg-surface-muted hover:text-ink disabled:opacity-30',
}

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-10 items-center justify-center gap-1 rounded-lg px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed ${buttonStyles[variant]} ${className}`}
      {...props}
    />
  )
}

export function TextInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-h-10 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 ${className}`}
      {...props}
    />
  )
}

/** A dollar amount field with the phone's number keypad. Value is the text as typed. */
export function MoneyInput({
  value,
  onChange,
  invalid,
  dollarSign = true,
  className = '',
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  value: string
  onChange: (text: string) => void
  invalid?: boolean
  /** Off in tight table cells, where the column heading makes the unit clear. */
  dollarSign?: boolean
}) {
  return (
    <div className={`relative ${className}`}>
      {dollarSign && (
        <span className="pointer-events-none absolute inset-y-0 left-2 flex items-center text-sm text-ink-muted">$</span>
      )}
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.target.select()}
        aria-invalid={invalid || undefined}
        className={`min-h-10 w-full rounded-lg border bg-surface pr-2 text-right ${dollarSign ? 'pl-5' : 'pl-2'} text-base tabular-nums text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
          invalid ? 'border-red-500 focus:ring-red-500/30' : 'border-line focus:border-accent focus:ring-accent/30'
        }`}
        {...props}
      />
    </div>
  )
}

/** Two or more mutually exclusive options shown side by side. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-line bg-surface-muted p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-8 rounded-md px-3 text-sm font-medium ${
            value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** A toggleable pill, e.g. for tags. */
export function Chip({
  selected,
  onToggle,
  children,
}: {
  selected: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={`min-h-8 rounded-full border px-3 text-sm transition-colors ${
        selected
          ? 'border-accent bg-accent/10 font-medium text-accent'
          : 'border-line text-ink-muted hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}

export function FieldError({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
      {children}
    </p>
  )
}

export function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="mt-8 first:mt-0">
      <h2 className="text-sm font-semibold tracking-wide text-ink-muted uppercase">{title}</h2>
      {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}
