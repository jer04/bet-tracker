import { describe, expect, it, vi } from 'vitest'
import { loadData, STORAGE_KEY, type KeyValueStorage } from './localData'
import { createStore } from './store'

function fakeStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial))
  const storage: KeyValueStorage & { items: Map<string, string> } = {
    items,
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, v),
  }
  return storage
}

const saved = (storage: { items: Map<string, string> }) => JSON.parse(storage.items.get(STORAGE_KEY)!)

describe('loadData', () => {
  it('first open: creates and saves the starting data', () => {
    const storage = fakeStorage()
    const result = loadData(storage)
    expect(result.status).toBe('seeded')
    expect(result.data.activities.map((a) => a.name)).toEqual(['Poker', 'Golf', 'Catan'])
    expect(result.data.betLabels).toHaveLength(5)
    expect(saved(storage)).toEqual(result.data)
  })

  it('later opens: loads what was saved', () => {
    const storage = fakeStorage()
    const first = loadData(storage).data
    const second = loadData(storage)
    expect(second).toEqual({ status: 'loaded', data: first })
  })

  it('unreadable data is backed up, not overwritten', () => {
    for (const bad of ['{not json', '{"version":2}', 'null', '[]']) {
      const storage = fakeStorage({ [STORAGE_KEY]: bad })
      const result = loadData(storage, () => new Date('2026-12-31T12:00:00Z'))
      expect(result.status, bad).toBe('recovered')
      if (result.status !== 'recovered') continue
      expect(result.backupKey).toBe('bet-tracker:corrupt:2026-12-31T12:00:00.000Z')
      expect(storage.items.get(result.backupKey)).toBe(bad)
      expect(saved(storage).activities).toHaveLength(3)
    }
  })
})

describe('store', () => {
  it('saves every change and notifies screens', () => {
    const storage = fakeStorage()
    const store = createStore(storage)
    const listener = vi.fn()
    store.subscribe(listener)

    store.update((d) => ({ ...d, people: [{ id: 'ann', name: 'Ann', tags: [] }] }))

    expect(store.getState().data.people).toHaveLength(1)
    expect(saved(storage).people).toEqual([{ id: 'ann', name: 'Ann', tags: [] }])
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('survives a reload of the page', () => {
    const storage = fakeStorage()
    createStore(storage).update((d) => ({ ...d, betLabels: [...d.betLabels, 'Wolf'] }))
    expect(createStore(storage).getState().data.betLabels).toContain('Wolf')
  })

  it('keeps the change in memory and reports it when saving fails', () => {
    const storage = fakeStorage()
    const store = createStore(storage)
    storage.setItem = () => {
      throw new Error('QuotaExceededError')
    }
    store.update((d) => ({ ...d, betLabels: [] }))
    expect(store.getState().data.betLabels).toEqual([])
    expect(store.getState().saveError).toBe('QuotaExceededError')
  })

  it('clears the error once a save works again', () => {
    const storage = fakeStorage()
    const store = createStore(storage)
    const realSet = storage.setItem
    storage.setItem = () => {
      throw new Error('full')
    }
    store.update((d) => d)
    storage.setItem = realSet
    store.update((d) => d)
    expect(store.getState().saveError).toBeNull()
  })

  it('runs in memory with an error when storage is blocked', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    const store = createStore({ getItem: blocked, setItem: blocked })
    expect(store.getState().data.activities).toHaveLength(3)
    expect(store.getState().saveError).toBe('blocked')
  })

  it('reload picks up a change saved by another tab', () => {
    const storage = fakeStorage()
    const tabA = createStore(storage)
    const tabB = createStore(storage)
    tabA.update((d) => ({ ...d, betLabels: ['Wolf'] }))
    tabB.reload()
    expect(tabB.getState().data.betLabels).toEqual(['Wolf'])
  })
})
