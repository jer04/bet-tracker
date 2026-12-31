import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatSignedCents } from '../domain/money'
import type { DateString } from '../domain/types'
import { niceTicks } from './chartScale'
import { formatDate } from './dates'
import { compactDollars } from './format'

export interface NetPoint {
  date: DateString
  /** Running total after this session. */
  cumulative: number
  /** This session's result. */
  net: number
  /** e.g. the activity name, shown in the tooltip. */
  label: string
}

const HEIGHT = 190
const M = { top: 14, right: 60, bottom: 26, left: 44 }

/**
 * Cumulative net over time: one 2px line, x by date, a highlighted zero line,
 * the latest total labelled at the end. Hover, drag or use arrow keys to read
 * any session. The session list below the chart is its table view.
 */
export function NetChart({ points }: { points: NetPoint[] }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(340)
  const [active, setActive] = useState<number | null>(null)

  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const plotW = width - M.left - M.right
  const plotH = HEIGHT - M.top - M.bottom

  // x: by date. Sessions on the same day are nudged apart so each stays reachable.
  const times = points.map((p) => Date.parse(p.date))
  const t0 = Math.min(...times)
  const t1 = Math.max(...times)
  const xs = points.map((_, i) => {
    if (t1 === t0) return M.left + (points.length === 1 ? plotW / 2 : (plotW * i) / (points.length - 1))
    return M.left + ((times[i] - t0) / (t1 - t0)) * plotW
  })
  for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] < 2) xs[i] = Math.min(xs[i - 1] + 2, M.left + plotW)

  // y: always include zero so above/below even is obvious.
  const values = points.map((p) => p.cumulative)
  const ticks = niceTicks(Math.min(0, ...values), Math.max(0, ...values))
  const yMin = ticks[0]
  const yMax = ticks[ticks.length - 1]
  const y = (v: number) => M.top + (yMax === yMin ? plotH / 2 : ((yMax - v) / (yMax - yMin)) * plotH)

  const path = points.map((p, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)},${y(p.cumulative).toFixed(1)}`).join('')
  const last = points.length - 1
  const shown = active ?? null

  const nearest = (clientX: number) => {
    const box = wrapRef.current!.getBoundingClientRect()
    const px = clientX - box.left
    let best = 0
    for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - px) < Math.abs(xs[best] - px)) best = i
    return best
  }
  const onPointer = (e: PointerEvent) => setActive(nearest(e.clientX))
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      const step = e.key === 'ArrowRight' ? 1 : -1
      setActive((a) => Math.min(last, Math.max(0, (a ?? (step > 0 ? -1 : last + 1)) + step)))
    } else if (e.key === 'Escape') setActive(null)
  }

  const p = shown !== null ? points[shown] : null
  // Put the tooltip beside the crosshair, on the side with more room, so it never covers the point.
  const TIP_W = 176
  const tipLeft =
    shown === null ? 0 : xs[shown] < width / 2 ? Math.min(xs[shown] + 12, width - TIP_W) : Math.max(xs[shown] - 12 - TIP_W, 0)

  return (
    <div
      ref={wrapRef}
      className="relative touch-pan-y select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 rounded-lg"
      tabIndex={0}
      role="img"
      aria-label={`Running net over ${points.length} sessions, now ${formatSignedCents(points[last].cumulative)}. Use the arrow keys to read each session.`}
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={() => setActive(null)}
      onKeyDown={onKey}
      onBlur={() => setActive(null)}
    >
      <svg width={width} height={HEIGHT} className="block overflow-visible" aria-hidden="true">
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={M.left}
              x2={M.left + plotW}
              y1={y(t)}
              y2={y(t)}
              stroke={t === 0 ? 'var(--color-ink-muted)' : 'var(--color-line)'}
              strokeWidth={1}
              shapeRendering="crispEdges"
            />
            <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--color-ink-muted)" className="tabular-nums">
              {compactDollars(t)}
            </text>
          </g>
        ))}

        <text x={xs[0]} y={HEIGHT - 6} textAnchor="start" fontSize={11} fill="var(--color-ink-muted)">
          {shortDate(points[0].date)}
        </text>
        {last > 0 && points[last].date !== points[0].date && (
          <text x={xs[last]} y={HEIGHT - 6} textAnchor="end" fontSize={11} fill="var(--color-ink-muted)">
            {shortDate(points[last].date)}
          </text>
        )}

        {shown !== null && (
          <line x1={xs[shown]} x2={xs[shown]} y1={M.top} y2={M.top + plotH} stroke="var(--color-ink-muted)" strokeWidth={1} shapeRendering="crispEdges" />
        )}

        <path d={path} fill="none" stroke="var(--color-accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {/* End point and its label */}
        <circle cx={xs[last]} cy={y(points[last].cumulative)} r={4} fill="var(--color-accent)" stroke="var(--color-surface)" strokeWidth={2} />
        <text x={xs[last] + 8} y={y(points[last].cumulative)} dy="0.32em" fontSize={12} fontWeight={600} fill="var(--color-ink)" className="tabular-nums">
          {formatSignedCents(points[last].cumulative).replace(/\.00$/, '')}
        </text>

        {shown !== null && (
          <circle cx={xs[shown]} cy={y(points[shown].cumulative)} r={5} fill="var(--color-accent)" stroke="var(--color-surface)" strokeWidth={2} />
        )}
      </svg>

      {p && (
        <div
          role="status"
          className="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg"
          style={{ left: tipLeft, width: TIP_W }}
        >
          <div className="font-medium text-ink">{formatDate(p.date)}</div>
          <div className="text-ink-muted">{p.label}</div>
          <div className="mt-1 flex justify-between gap-2 text-ink">
            <span className="text-ink-muted">Session</span>
            <span className="tabular-nums">{formatSignedCents(p.net)}</span>
          </div>
          <div className="flex justify-between gap-2 text-ink">
            <span className="text-ink-muted">Running total</span>
            <span className="font-semibold tabular-nums">{formatSignedCents(p.cumulative)}</span>
          </div>
        </div>
      )}
    </div>
  )
}

/** "2026-03-01" → "Mar 1, 2026" */
function shortDate(date: DateString): string {
  return formatDate(date).replace(/^\w+, /, '')
}
