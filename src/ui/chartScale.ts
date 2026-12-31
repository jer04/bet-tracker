/** 3–6 evenly spaced round numbers (in cents) covering lo..hi, for chart gridlines. */
export function niceTicks(lo: number, hi: number): number[] {
  if (lo === hi) return [lo - 1000, lo, lo + 1000]
  const rough = (hi - lo) / 4
  const mag = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rough)!
  const start = Math.floor(lo / step) * step
  const ticks: number[] = []
  for (let t = start; t < hi + step; t += step) {
    ticks.push(Math.round(t))
    if (t >= hi) break
  }
  return ticks
}
