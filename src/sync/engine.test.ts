import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppData } from '../domain/types'
import { createStore } from '../storage/store'
import { createSyncEngine } from './engine'
import { GistError, type GistApi } from './gistApi'
import { loadConfig } from './syncConfig'

/** An in-memory stand-in for GitHub's Gist API. */
function fakeGitHub() {
  const gists = new Map<string, { data: AppData | null; version: number }>()
  let next = 1
  const gh = {
    gists,
    offline: false,
    badToken: false,
    calls: [] as string[],
    /** Simulate another device saving to the backup. */
    editElsewhere(id: string, change: (d: AppData) => AppData) {
      const g = gists.get(id)!
      gists.set(id, { data: change(g.data!), version: g.version + 1 })
    },
    api: (): GistApi => {
      const guard = (name: string) => {
        gh.calls.push(name)
        if (gh.offline) throw new GistError('offline', 'offline')
        if (gh.badToken) throw new GistError('auth', 'bad token')
      }
      const snap = (id: string) => {
        const g = gists.get(id)
        if (!g) throw new GistError('notFound', 'not found')
        return { id, version: `v${g.version}`, data: g.data && structuredClone(g.data) }
      }
      return {
        verify: async () => guard('verify'),
        find: async () => (guard('find'), [...gists.keys()][0] ?? null),
        create: async (data) => {
          guard('create')
          const id = `gist${next++}`
          gists.set(id, { data: structuredClone(data), version: 1 })
          return snap(id)
        },
        read: async (id) => (guard('read'), snap(id)),
        write: async (id, data) => {
          guard('write')
          const g = gists.get(id)
          if (!g) throw new GistError('notFound', 'not found')
          gists.set(id, { data: structuredClone(data), version: g.version + 1 })
          return snap(id)
        },
      }
    },
  }
  return gh
}

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    items,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
  }
}

/** A device: its own storage, store and sync engine, all talking to the same fake GitHub. */
function device(gh: ReturnType<typeof fakeGitHub>, storage = memoryStorage()) {
  const store = createStore(storage)
  const engine = createSyncEngine({ store, storage, makeApi: gh.api, now: () => new Date('2026-12-31T12:00:00Z') })
  engine.start()
  return { store, engine, storage }
}

const addPerson = (name: string) => (d: AppData): AppData => ({ ...d, people: [...d.people, { id: name, name, tags: [] }] })
const names = (d: AppData) => d.people.map((p) => p.name)

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('connecting', () => {
  it('creates a backup from this device when the account has none', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    phone.store.update(addPerson('Ann'))
    await phone.engine.connect('  token  ')
    expect(phone.engine.getState()).toMatchObject({ status: { kind: 'synced' }, gistId: 'gist1', pending: false })
    expect(names(gh.gists.get('gist1')!.data!)).toEqual(['Ann'])
    expect(loadConfig(phone.storage)?.token).toBe('token')
  })

  it('a fresh install finds the existing backup and loads it', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    phone.store.update(addPerson('Ann'))
    await phone.engine.connect('t')

    const newPhone = device(gh)
    await newPhone.engine.connect('t')
    expect(names(newPhone.store.getState().data)).toEqual(['Ann'])
    expect(newPhone.engine.getState().status.kind).toBe('synced')
  })

  it('asks which to keep when this device and the backup both have data', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    phone.store.update(addPerson('Ann'))
    await phone.engine.connect('t')

    const laptop = device(gh)
    laptop.store.update(addPerson('Zed'))
    await laptop.engine.connect('t')
    expect(laptop.engine.getState().status).toMatchObject({ kind: 'conflict', firstConnect: true })
    expect(names(laptop.store.getState().data)).toEqual(['Zed']) // nothing overwritten yet
  })

  it('rejects a bad token without saving anything', async () => {
    const gh = fakeGitHub()
    gh.badToken = true
    const phone = device(gh)
    await expect(phone.engine.connect('nope')).rejects.toThrow('bad token')
    expect(loadConfig(phone.storage)).toBeNull()
    expect(phone.engine.getState().status.kind).toBe('off')
  })
})

describe('saving', () => {
  it('pushes a change shortly after it’s made, batching quick edits', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    await phone.engine.connect('t')
    gh.calls.length = 0

    phone.store.update(addPerson('Ann'))
    phone.store.update(addPerson('Bob'))
    expect(phone.engine.getState().pending).toBe(true)
    await vi.advanceTimersByTimeAsync(1500)

    expect(gh.calls.filter((c) => c === 'write')).toHaveLength(1)
    expect(names(gh.gists.get('gist1')!.data!)).toEqual(['Ann', 'Bob'])
    expect(phone.engine.getState()).toMatchObject({ pending: false, status: { kind: 'synced' } })
  })

  it('does nothing when sync isn’t set up', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    phone.store.update(addPerson('Ann'))
    await vi.advanceTimersByTimeAsync(5000)
    expect(gh.calls).toEqual([])
    expect(phone.engine.getState().status.kind).toBe('off')
  })

  it('offline: keeps the change and pushes it once back online', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    await phone.engine.connect('t')

    gh.offline = true
    phone.store.update(addPerson('Ann'))
    await vi.advanceTimersByTimeAsync(1500)
    expect(phone.engine.getState()).toMatchObject({ pending: true, status: { kind: 'offline' } })
    expect(names(gh.gists.get('gist1')!.data!)).toEqual([])

    gh.offline = false
    await phone.engine.syncNow() // what the 'online' event triggers
    expect(names(gh.gists.get('gist1')!.data!)).toEqual(['Ann'])
    expect(phone.engine.getState()).toMatchObject({ pending: false, status: { kind: 'synced' } })
  })

  it('unsynced changes survive the app being closed', async () => {
    const gh = fakeGitHub()
    const storage = memoryStorage()
    const phone = device(gh, storage)
    await phone.engine.connect('t')
    gh.offline = true
    phone.store.update(addPerson('Ann'))
    phone.engine.stop()

    gh.offline = false
    const reopened = device(gh, storage) // start() pulls, sees pending, pushes
    await vi.runAllTimersAsync()
    expect(reopened.engine.getState().pending).toBe(false)
    expect(names(gh.gists.get('gist1')!.data!)).toEqual(['Ann'])
  })
})

describe('pulling', () => {
  it('on open, picks up changes made on another device', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    await phone.engine.connect('t')
    gh.editElsewhere('gist1', addPerson('FromLaptop'))

    await phone.engine.syncNow()
    expect(names(phone.store.getState().data)).toEqual(['FromLaptop'])
  })

  it('a pulled backup is not pushed straight back', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    await phone.engine.connect('t')
    gh.editElsewhere('gist1', addPerson('FromLaptop'))
    gh.calls.length = 0
    await phone.engine.syncNow()
    await vi.runAllTimersAsync()
    expect(gh.calls).toEqual(['read'])
  })
})

describe('conflicts', () => {
  async function conflicted() {
    const gh = fakeGitHub()
    const phone = device(gh)
    await phone.engine.connect('t')
    gh.editElsewhere('gist1', addPerson('FromLaptop'))
    phone.store.update(addPerson('FromPhone'))
    await vi.advanceTimersByTimeAsync(1500)
    return { gh, phone }
  }

  it('warns instead of overwriting when both sides changed', async () => {
    const { gh, phone } = await conflicted()
    expect(phone.engine.getState().status).toMatchObject({ kind: 'conflict', firstConnect: false })
    expect(names(gh.gists.get('gist1')!.data!)).toEqual(['FromLaptop'])
    expect(names(phone.store.getState().data)).toEqual(['FromPhone'])
  })

  it('stays paused until you choose, even after more edits', async () => {
    const { gh, phone } = await conflicted()
    phone.store.update(addPerson('More'))
    await vi.advanceTimersByTimeAsync(1500)
    expect(phone.engine.getState().status.kind).toBe('conflict')
    expect(names(gh.gists.get('gist1')!.data!)).toEqual(['FromLaptop'])
  })

  it('keep this device: overwrites the backup', async () => {
    const { gh, phone } = await conflicted()
    await phone.engine.keepThisDevice()
    expect(names(gh.gists.get('gist1')!.data!)).toEqual(['FromPhone'])
    expect(phone.engine.getState()).toMatchObject({ pending: false, status: { kind: 'synced' } })
  })

  it('use the backup: replaces this device’s data', async () => {
    const { gh, phone } = await conflicted()
    phone.engine.useBackup()
    expect(names(phone.store.getState().data)).toEqual(['FromLaptop'])
    expect(phone.engine.getState()).toMatchObject({ pending: false, status: { kind: 'synced' } })
    gh.calls.length = 0
    await vi.runAllTimersAsync()
    expect(gh.calls).toEqual([]) // nothing pushed back
  })
})

describe('clearing the local cache', () => {
  it('replaces this device’s data with the backup, unsynced changes included', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    phone.store.update(addPerson('Ann'))
    await phone.engine.connect('t')
    gh.offline = true
    phone.store.update(addPerson('Typo'))
    await vi.advanceTimersByTimeAsync(1500)
    gh.offline = false

    await phone.engine.resetFromBackup()
    expect(names(phone.store.getState().data)).toEqual(['Ann'])
    expect(phone.engine.getState()).toMatchObject({ pending: false, status: { kind: 'synced' } })
  })

  it('leaves local data alone if the backup can’t be reached', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    phone.store.update(addPerson('Ann'))
    await phone.engine.connect('t')
    gh.offline = true
    await expect(phone.engine.resetFromBackup()).rejects.toThrow()
    expect(names(phone.store.getState().data)).toEqual(['Ann'])
  })
})

describe('errors and disconnecting', () => {
  it('reports a revoked token', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    await phone.engine.connect('t')
    gh.badToken = true
    await phone.engine.syncNow()
    expect(phone.engine.getState().status).toEqual({ kind: 'error', message: 'bad token' })
  })

  it('disconnect forgets the token but keeps the data', async () => {
    const gh = fakeGitHub()
    const phone = device(gh)
    phone.store.update(addPerson('Ann'))
    await phone.engine.connect('t')
    phone.engine.disconnect()
    expect(loadConfig(phone.storage)).toBeNull()
    expect(names(phone.store.getState().data)).toEqual(['Ann'])
    expect(gh.gists.size).toBe(1)
  })
})
