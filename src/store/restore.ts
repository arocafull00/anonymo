import { create } from 'zustand'
import type { Session } from '@/core/types'
import { countTokens, restorer, unknownTokens, type Hit } from '@/core/matcher'
import { exportRestored, loadFile, textDoc, type LoadedDoc, type Output } from '@/formats'
import { useSessions } from './sessions'

interface RestoreState {
  status: 'idle' | 'reading' | 'ready' | 'error'
  error?: string
  doc?: LoadedDoc
  sessionId?: string
  /** Cómo se eligió la sesión: guardada en el archivo, adivinada por las etiquetas o elegida a mano */
  sessionSource?: 'archivo' | 'etiquetas' | 'manual'
  output?: Output
  hits: Hit[]
  unknown: string[]
  open: (input: File | string) => Promise<void>
  setSession: (id: string) => Promise<void>
  reset: () => void
}

function guessSession(doc: LoadedDoc, sessions: Session[]): { id?: string; source?: RestoreState['sessionSource'] } {
  if (doc.sessionId && sessions.some((s) => s.id === doc.sessionId)) return { id: doc.sessionId, source: 'archivo' }
  let best: { id: string; n: number } | undefined
  for (const s of sessions) {
    const n = countTokens(doc.text, s.entities)
    if (n > 0 && (!best || n > best.n)) best = { id: s.id, n }
  }
  return best ? { id: best.id, source: 'etiquetas' } : {}
}

export const useRestore = create<RestoreState>()((set, get) => {
  const compute = async () => {
    const { doc, sessionId } = get()
    const session = useSessions.getState().sessions.find((s) => s.id === sessionId)
    if (!doc || !session) {
      set({ output: undefined, hits: [], unknown: doc ? unknownTokens(doc.text) : [] })
      return
    }
    const output = await exportRestored(doc, session.entities)
    set({ output, hits: restorer(session.entities).find(doc.text), unknown: unknownTokens(output.text) })
  }

  return {
    status: 'idle',
    hits: [],
    unknown: [],
    open: async (input) => {
      set({ status: 'reading', error: undefined, doc: undefined, output: undefined, hits: [], unknown: [] })
      try {
        const doc = typeof input === 'string' ? textDoc(input, 'respuesta-ia.txt') : await loadFile(input)
        const { id, source } = guessSession(doc, useSessions.getState().sessions)
        set({ doc, sessionId: id, sessionSource: source, status: 'ready' })
        await compute()
      } catch (e) {
        set({ status: 'error', error: e instanceof Error ? e.message : String(e) })
      }
    },
    setSession: async (id) => {
      set({ sessionId: id, sessionSource: 'manual' })
      await compute()
    },
    reset: () => set({ status: 'idle', doc: undefined, output: undefined, sessionId: undefined, sessionSource: undefined, hits: [], unknown: [], error: undefined }),
  }
})
