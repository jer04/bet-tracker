import { describe, expect, it, vi } from 'vitest'
import { seedData } from '../domain/seed'
import { createGistApi, GIST_FILE, serializeBackup, type Fetch } from './gistApi'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

describe('gist API', () => {
  it('sends the token and creates a private Gist', async () => {
    const fetchFn = vi.fn<Fetch>(async () => json({ id: 'g1', history: [{ version: 'abc' }], files: {} }))
    const api = createGistApi('secret', fetchFn)
    const snap = await api.create(seedData(() => 'x'))

    const [url, init = {}] = fetchFn.mock.calls[0]
    expect(url).toBe('https://api.github.com/gists')
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret')
    const body = JSON.parse(init.body as string)
    expect(body.public).toBe(false)
    expect(Object.keys(body.files)).toEqual([GIST_FILE])
    expect(snap).toMatchObject({ id: 'g1', version: 'abc' })
  })

  it('reads the backup and its version', async () => {
    const data = seedData(() => 'x')
    const api = createGistApi('t', async () =>
      json({ id: 'g1', history: [{ version: 'v9' }], files: { [GIST_FILE]: { content: serializeBackup(data) } } }),
    )
    expect(await api.read('g1')).toEqual({ id: 'g1', version: 'v9', data })
  })

  it('downloads the full file when GitHub truncates it', async () => {
    const data = seedData(() => 'x')
    const fetchFn = vi.fn<Fetch>(async (url) =>
      String(url).startsWith('https://raw')
        ? new Response(serializeBackup(data))
        : json({ id: 'g1', history: [{ version: 'v1' }], files: { [GIST_FILE]: { content: '{"trunc', truncated: true, raw_url: 'https://raw.example/x' } } }),
    )
    expect((await createGistApi('t', fetchFn).read('g1')).data).toEqual(data)
  })

  it('finds an existing backup among the account’s Gists', async () => {
    const api = createGistApi('t', async () => json([{ id: 'other', files: { 'notes.md': {} } }, { id: 'mine', files: { [GIST_FILE]: {} } }]))
    expect(await api.find()).toBe('mine')
  })

  it('turns failures into plain-language errors', async () => {
    const cases: [() => Promise<Response>, string][] = [
      [async () => json({}, 401), 'auth'],
      [async () => json({}, 403), 'auth'],
      [async () => json({}, 404), 'notFound'],
      [async () => json({}, 500), 'other'],
      [async () => Promise.reject(new TypeError('Failed to fetch')), 'offline'],
    ]
    for (const [respond, kind] of cases) {
      await expect(createGistApi('t', respond as Fetch).verify()).rejects.toMatchObject({ kind })
    }
  })
})
