import type { SessionDraft } from '../domain/sessionDraft'

/**
 * Keeps a half-entered new session across app restarts. Phones often close
 * home-screen apps in the background, and losing a poker night mid-entry
 * would be painful. This is a convenience only: if storage fails, the draft
 * just isn't kept.
 */

const KEY = 'bet-tracker:draft:new'

export function loadDraft(): SessionDraft | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const draft = JSON.parse(raw) as SessionDraft
    return Array.isArray(draft?.bets) && Array.isArray(draft?.participantIds) ? draft : null
  } catch {
    return null
  }
}

export function saveDraft(draft: SessionDraft): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft))
  } catch {
    // Not worth interrupting anyone over.
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Ignore.
  }
}
