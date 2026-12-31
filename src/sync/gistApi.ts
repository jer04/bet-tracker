import { parseAppData } from '../storage/localData'
import type { AppData } from '../domain/types'

/**
 * The few GitHub Gist API calls sync needs. The backup is one JSON file in a
 * private Gist. Every save creates a new Gist version; comparing version ids
 * tells us whether the backup changed since this device last synced.
 */

export const GIST_FILE = 'bet-tracker.json'
const API = 'https://api.github.com'

export type Fetch = typeof fetch

export interface GistSnapshot {
  id: string
  /** GitHub's id for this version of the Gist. Changes on every save. */
  version: string
  /** Null if the file is missing or unreadable. */
  data: AppData | null
}

export type GistErrorKind = 'auth' | 'notFound' | 'offline' | 'other'

export class GistError extends Error {
  readonly kind: GistErrorKind

  constructor(kind: GistErrorKind, message: string) {
    super(message)
    this.kind = kind
  }
}

interface GistResponse {
  id: string
  history?: { version: string }[]
  files: Record<string, { content?: string; truncated?: boolean; raw_url?: string } | null>
}

export function createGistApi(token: string, fetchFn: Fetch = (...args) => fetch(...args)) {
  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    let res: Response
    try {
      res = await fetchFn(`${API}${path}`, {
        ...init,
        cache: 'no-store',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
      })
    } catch {
      throw new GistError('offline', 'Couldn’t reach GitHub. Check your connection.')
    }
    if (res.status === 401) throw new GistError('auth', 'GitHub didn’t accept the token. It may be wrong, expired or revoked.')
    if (res.status === 403) throw new GistError('auth', 'The token doesn’t have Gist access, or GitHub is rate-limiting requests.')
    if (res.status === 404) throw new GistError('notFound', 'The backup Gist wasn’t found.')
    if (!res.ok) throw new GistError('other', `GitHub returned an error (${res.status}).`)
    return (await res.json()) as T
  }

  async function snapshot(gist: GistResponse): Promise<GistSnapshot> {
    const file = gist.files[GIST_FILE]
    let content = file?.content ?? null
    // GitHub truncates large files in the API response; the full text is at raw_url.
    if (file?.truncated && file.raw_url) {
      try {
        content = await (await fetchFn(file.raw_url, { cache: 'no-store' })).text()
      } catch {
        throw new GistError('offline', 'Couldn’t download the full backup.')
      }
    }
    return { id: gist.id, version: gist.history?.[0]?.version ?? '', data: content ? parseBackup(content) : null }
  }

  const body = (data: AppData) =>
    JSON.stringify({ files: { [GIST_FILE]: { content: serializeBackup(data) } } })

  return {
    /** Checks the token works. */
    async verify(): Promise<void> {
      await call('/user')
    },

    /** Looks through the account's Gists for an existing backup. */
    async find(): Promise<string | null> {
      for (let page = 1; page <= 10; page++) {
        const gists = await call<GistResponse[]>(`/gists?per_page=100&page=${page}`)
        const match = gists.find((g) => g.files[GIST_FILE])
        if (match) return match.id
        if (gists.length < 100) break
      }
      return null
    },

    async create(data: AppData): Promise<GistSnapshot> {
      const gist = await call<GistResponse>('/gists', {
        method: 'POST',
        body: JSON.stringify({
          description: 'Bet Tracker backup',
          public: false,
          files: { [GIST_FILE]: { content: serializeBackup(data) } },
        }),
      })
      return { id: gist.id, version: gist.history?.[0]?.version ?? '', data }
    },

    async read(id: string): Promise<GistSnapshot> {
      return snapshot(await call<GistResponse>(`/gists/${encodeURIComponent(id)}`))
    },

    async write(id: string, data: AppData): Promise<GistSnapshot> {
      const gist = await call<GistResponse>(`/gists/${encodeURIComponent(id)}`, { method: 'PATCH', body: body(data) })
      return { id: gist.id, version: gist.history?.[0]?.version ?? '', data }
    },
  }
}

export type GistApi = ReturnType<typeof createGistApi>

export function serializeBackup(data: AppData): string {
  return JSON.stringify(data, null, 1)
}

export function parseBackup(content: string): AppData | null {
  return parseAppData(content)
}
