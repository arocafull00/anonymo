import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Session } from '@/core/types'
import { idbStorage } from './storage'

interface SessionsState {
  sessions: Session[]
  hydrated: boolean
  upsert: (s: Session) => void
  rename: (id: string, name: string) => void
  remove: (id: string) => void
  clear: () => void
}

/** Historial de tablas de correspondencias, guardado solo en este navegador (IndexedDB). */
export const useSessions = create<SessionsState>()(
  persist(
    (set) => ({
      sessions: [],
      hydrated: false,
      upsert: (s) =>
        set((st) => {
          const rest = st.sessions.filter((x) => x.id !== s.id)
          return { sessions: [{ ...s, updatedAt: Date.now() }, ...rest] }
        }),
      rename: (id, name) => set((st) => ({ sessions: st.sessions.map((s) => (s.id === id ? { ...s, name, updatedAt: Date.now() } : s)) })),
      remove: (id) => set((st) => ({ sessions: st.sessions.filter((s) => s.id !== id) })),
      clear: () => set({ sessions: [] }),
    }),
    {
      name: 'anonymo-sessions',
      storage: idbStorage,
      version: 1,
      partialize: (s) => ({ sessions: s.sessions }),
      onRehydrateStorage: () => () => useSessions.setState({ hydrated: true }),
    },
  ),
)
