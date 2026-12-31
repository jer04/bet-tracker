import { describe, expect, it } from 'vitest'
import { createLock, RELOCK_AFTER_MS } from './lock'
import { checkPin, hasPin, isValidPin, removePin, setPin } from './pin'

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    items,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
  }
}

describe('PIN', () => {
  it('only accepts 4 digits', () => {
    expect(isValidPin('1234')).toBe(true)
    for (const bad of ['123', '12345', '12a4', '', ' 1234']) expect(isValidPin(bad)).toBe(false)
  })

  it('checks the right PIN and rejects others', async () => {
    const s = memoryStorage()
    expect(hasPin(s)).toBe(false)
    await setPin(s, '2468')
    expect(hasPin(s)).toBe(true)
    expect(await checkPin(s, '2468')).toBe(true)
    expect(await checkPin(s, '2469')).toBe(false)
  })

  it('never stores the PIN itself', async () => {
    const s = memoryStorage()
    await setPin(s, '2468')
    expect([...s.items.values()].join()).not.toContain('2468')
  })

  it('the same PIN hashes differently each time it’s set', async () => {
    const a = memoryStorage()
    const b = memoryStorage()
    await setPin(a, '1111')
    await setPin(b, '1111')
    expect([...a.items.values()]).not.toEqual([...b.items.values()])
  })

  it('can be removed', async () => {
    const s = memoryStorage()
    await setPin(s, '1111')
    removePin(s)
    expect(hasPin(s)).toBe(false)
    expect(await checkPin(s, '1111')).toBe(false)
  })

  it('refuses to set an invalid PIN', async () => {
    await expect(setPin(memoryStorage(), '12')).rejects.toThrow('A PIN is 4 digits.')
  })
})

describe('lock', () => {
  it('starts locked when a PIN is set, unlocked when not', () => {
    expect(createLock({ locked: true }).isLocked()).toBe(true)
    expect(createLock({ locked: false }).isLocked()).toBe(false)
  })

  it('locks again after a long time in the background', () => {
    let t = 0
    const lock = createLock({ locked: true, now: () => t })
    lock.unlock()
    lock.onHidden()
    t = RELOCK_AFTER_MS - 1
    lock.onVisible()
    expect(lock.isLocked()).toBe(false) // quick app switch: stays open
    lock.onHidden()
    t += RELOCK_AFTER_MS
    lock.onVisible()
    expect(lock.isLocked()).toBe(true)
  })

  it('never locks when no PIN is set', () => {
    let t = 0
    const lock = createLock({ locked: false, now: () => t })
    lock.onHidden()
    t = RELOCK_AFTER_MS * 10
    lock.onVisible()
    expect(lock.isLocked()).toBe(false)
  })

  it('starts relocking once a PIN is turned on, and stops when turned off', () => {
    let t = 0
    const lock = createLock({ locked: false, now: () => t })
    lock.setEnabled(true)
    lock.onHidden()
    t = RELOCK_AFTER_MS
    lock.onVisible()
    expect(lock.isLocked()).toBe(true)
    lock.setEnabled(false)
    expect(lock.isLocked()).toBe(false)
  })
})
