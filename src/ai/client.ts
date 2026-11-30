/** Cliente de la IA local: arranca el worker una vez y lo reutiliza. */
import { CONFIG } from '@/config'
import type { Mention } from '@/core/types'
import type { AiIn, AiOut } from './protocol'

let worker: Worker | null = null
let ready: Promise<void> | null = null
const listeners = new Set<(m: AiOut) => void>()

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./ner.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<AiOut>) => listeners.forEach((l) => l(e.data))
  }
  return worker
}

const send = (m: AiIn) => getWorker().postMessage(m)

function listen(fn: (m: AiOut) => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Descarga (la primera vez) y prepara el modelo. onProgress recibe un valor de 0 a 1. */
export function loadModel(onProgress?: (p: number) => void): Promise<void> {
  if (ready) return ready
  ready = new Promise<void>((resolve, reject) => {
    const off = listen((m) => {
      if (m.type === 'load-progress' && m.total) onProgress?.(m.loaded / m.total)
      if (m.type === 'ready') {
        off()
        resolve()
      }
      if (m.type === 'error' && !m.id) {
        off()
        ready = null
        reject(new Error(m.message))
      }
    })
    const base = new URL(import.meta.env.BASE_URL, location.href)
    const host = /^https?:\/\//.test(CONFIG.modelHost) ? CONFIG.modelHost : new URL(CONFIG.modelHost.replace(/^\//, ''), base).href
    send({ type: 'load', modelId: CONFIG.modelId, modelHost: host })
  })
  return ready
}

let seq = 0

/** Analiza un texto y devuelve las menciones encontradas por la IA. onProgress recibe un valor de 0 a 1. */
export async function runNer(text: string, onProgress?: (p: number) => void): Promise<Mention[]> {
  await loadModel()
  const id = `r${++seq}`
  return new Promise<Mention[]>((resolve, reject) => {
    const off = listen((m) => {
      if (m.type === 'run-progress' && m.id === id) onProgress?.(m.done / m.total)
      if (m.type === 'result' && m.id === id) {
        off()
        resolve(m.spans.map((s) => ({ start: s.start, end: s.end, text: text.slice(s.start, s.end), category: s.category, source: 'ia', score: s.score })))
      }
      if (m.type === 'error' && m.id === id) {
        off()
        reject(new Error(m.message))
      }
    })
    send({ type: 'run', id, text })
  })
}

/** ¿Está el modelo ya en la caché del navegador? (para no volver a avisar de la descarga) */
export async function isModelCached(): Promise<boolean> {
  try {
    if (!('caches' in self)) return false
    const cache = await caches.open('transformers-cache')
    const keys = await cache.keys()
    return keys.some((k) => k.url.includes(CONFIG.modelId) && k.url.endsWith('.onnx'))
  } catch {
    return false
  }
}

export async function clearModelCache(): Promise<void> {
  try {
    await caches.delete('transformers-cache')
  } finally {
    worker?.terminate()
    worker = null
    ready = null
  }
}
