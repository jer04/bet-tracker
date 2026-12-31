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
