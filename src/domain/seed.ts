import type { AppData } from './types'

/** What a brand-new install starts with. Everything here is editable in Settings. */
export function seedData(newId: () => string = () => crypto.randomUUID()): AppData {
  return {
    version: 1,
    activities: ['Poker', 'Golf', 'Catan'].map((name) => ({ id: newId(), name })),
    people: [],
    betLabels: ['Nassau', 'Skins', 'Closest to Pin', 'Long Drive', 'Poker Cash Game'],
    sessions: [],
  }
}
