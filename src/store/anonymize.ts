import { create } from 'zustand'
import type { Category, Entity, Mention, ProfileId, Session } from '@/core/types'
import { addManual as addManualEntity, analyze, countOccurrences } from '@/core'
import { uid } from '@/core/text'
import { loadFile, textDoc, type LoadedDoc, type PdfReadProgress } from '@/formats'
import { aiEnabled, categoriesFor, useSettings } from './settings'
import { useSessions } from './sessions'

export type AnonStatus = 'idle' | 'reading' | 'analyzing' | 'ready' | 'error'
export type AiStatus = 'off' | 'downloading' | 'running' | 'done' | 'error'

interface AnonState {
  status: AnonStatus
  error?: string
  doc?: LoadedDoc
  /** Progreso del OCR mientras se lee un PDF escaneado */
  ocr?: PdfReadProgress
  profileId: ProfileId
  entities: Entity[]
  sessionId: string
  /** La sesión ya se ha guardado en el historial (se guarda al descargar o copiar) */
  saved: boolean
  ai: AiStatus
  aiProgress: number
  aiError?: string
  aiMentions: Mention[]
  open: (input: File | string) => Promise<void>
  toggle: (id: string, enabled?: boolean) => void
  toggleCategory: (c: Category, enabled: boolean) => void
  update: (id: string, patch: Partial<Pick<Entity, 'token' | 'restoreAs' | 'category'>>) => void
  addManual: (value: string, category: Category) => void
  markSaved: () => void
  reset: () => void
}

function runAnalysis(doc: LoadedDoc, profileId: ProfileId, ai: Mention[]): Entity[] {
  const s = useSettings.getState()
  return analyze(doc.text, {
    categories: categoriesFor(s, profileId),
    always: s.always,
    never: s.never,
    extra: doc.extra,
    ai,
  })
}

export const useAnonymize = create<AnonState>()((set, get) => {
  /** Guarda los cambios en el historial si la sesión ya estaba guardada */
  const persistIfSaved = () => {
    const st = get()
    if (!st.saved || !st.doc) return
    const prev = useSessions.getState().sessions.find((x) => x.id === st.sessionId)
    const session: Session = {
      id: st.sessionId,
      name: prev?.name ?? st.doc.name,
      fileName: st.doc.name,
      createdAt: prev?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
      profileId: st.profileId,
      entities: st.entities,
    }
    useSessions.getState().upsert(session)
  }

  const setEntities = (entities: Entity[]) => {
    set({ entities })
    persistIfSaved()
  }

  return {
    status: 'idle',
    profileId: 'general',
    entities: [],
    sessionId: uid('s'),
    saved: false,
    ai: 'off',
    aiProgress: 0,
    aiMentions: [],

    open: async (input) => {
      const profileId = useSettings.getState().profileId
      const sessionId = uid('s')
      set({ status: 'reading', error: undefined, doc: undefined, ocr: undefined, entities: [], profileId, sessionId, saved: false, ai: 'off', aiProgress: 0, aiError: undefined, aiMentions: [] })
      let doc: LoadedDoc
      try {
        doc =
          typeof input === 'string'
            ? textDoc(input)
            : await loadFile(input, { onOcrProgress: (ocr) => get().sessionId === sessionId && set({ ocr }) })
        // El usuario ha vuelto atrás o ha abierto otro archivo mientras se leía este
        if (get().sessionId !== sessionId) return
        if (!doc.text.trim())
          throw new Error(
            doc.ocrPages
              ? 'No se ha podido reconocer texto en el PDF escaneado. Comprueba que la imagen se ve con nitidez y no está girada.'
              : 'No se ha encontrado texto en el documento.',
          )
      } catch (e) {
        if (get().sessionId === sessionId) set({ status: 'error', error: e instanceof Error ? e.message : String(e), ocr: undefined })
        return
      }
      set({ doc, status: 'analyzing', ocr: undefined })
      // Dejar que la interfaz pinte el estado antes del análisis síncrono
      await new Promise((r) => setTimeout(r, 30))
      set({ entities: runAnalysis(doc, profileId, []), status: 'ready' })

      if (!aiEnabled(useSettings.getState(), profileId)) return
      const { loadModel, runNer } = await import('@/ai/client')
      try {
        set({ ai: 'downloading', aiProgress: 0 })
        await loadModel((p) => set({ aiProgress: p }))
        if (get().sessionId !== sessionId) return
        set({ ai: 'running', aiProgress: 0 })
        const aiMentions = await runNer(doc.text, (p) => set({ aiProgress: p }))
        if (get().sessionId !== sessionId) return
        // Rehacer la tabla con lo que ha encontrado la IA, conservando lo que el usuario ya haya cambiado
        const before = get().entities
        const next = runAnalysis(doc, profileId, aiMentions)
        const prevByVariant = new Map<string, Entity>()
        for (const e of before) for (const v of e.variants) prevByVariant.set(`${e.category}:${v}`, e)
        const merged = next.map((e) => {
          const old = e.variants.map((v) => prevByVariant.get(`${e.category}:${v}`)).find(Boolean)
          return old ? { ...e, enabled: old.enabled, restoreAs: old.restoreAs === old.canonical ? e.restoreAs : old.restoreAs } : e
        })
        const manual = before.filter((e) => e.source === 'manual' && !merged.some((m) => m.token === e.token))
        set({ ai: 'done', aiMentions })
        setEntities(countOccurrences(doc.text, [...merged, ...manual]))
      } catch (e) {
        set({ ai: 'error', aiError: e instanceof Error ? e.message : String(e) })
      }
    },

    toggle: (id, enabled) => setEntities(get().entities.map((e) => (e.id === id ? { ...e, enabled: enabled ?? !e.enabled } : e))),

    toggleCategory: (c, enabled) => setEntities(get().entities.map((e) => (e.category === c ? { ...e, enabled } : e))),

    update: (id, patch) => setEntities(get().entities.map((e) => (e.id === id ? { ...e, ...patch } : e))),

    addManual: (value, category) => {
      const doc = get().doc
      if (!doc) return
      setEntities(addManualEntity(doc.text, get().entities, value, category))
    },

    markSaved: () => {
      set({ saved: true })
      persistIfSaved()
    },

    reset: () => set({ status: 'idle', doc: undefined, ocr: undefined, entities: [], error: undefined, sessionId: uid('s'), saved: false, ai: 'off', aiProgress: 0, aiMentions: [] }),
  }
})
