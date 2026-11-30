/// <reference lib="webworker" />
/**
 * IA local: reconocimiento de entidades (personas, organizaciones y lugares) con transformers.js.
 * Se ejecuta en un Web Worker para no bloquear la página. El texto nunca sale del navegador.
 */
import { env, pipeline, type TokenClassificationPipeline } from '@huggingface/transformers'
import type { AiIn, AiOut, AiSpan } from './protocol'

declare const self: DedicatedWorkerGlobalScope

let ner: TokenClassificationPipeline | null = null
let loading: Promise<TokenClassificationPipeline> | null = null

const post = (m: AiOut) => self.postMessage(m)

const LABELS: Record<string, AiSpan['category']> = { PER: 'PERSONA', ORG: 'ORGANIZACION', LOC: 'LUGAR' }

async function load(msg: Extract<AiIn, { type: 'load' }>) {
  if (ner) return ner
  if (loading) return loading
  if (/^https?:\/\//.test(msg.modelHost)) {
    env.allowRemoteModels = true
    env.allowLocalModels = false
    env.remoteHost = msg.modelHost
  } else {
    env.allowRemoteModels = false
    env.allowLocalModels = true
    env.localModelPath = msg.modelHost
  }
  const onnx = env.backends.onnx as { wasm?: { numThreads?: number } }
  if (onnx.wasm) onnx.wasm.numThreads = 1
  const files = new Map<string, { loaded: number; total: number }>()
  loading = pipeline('token-classification', msg.modelId, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (p.status === 'progress' && p.file) {
        files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 })
        let loaded = 0
        let total = 0
        for (const f of files.values()) {
          loaded += f.loaded
          total += f.total
        }
        post({ type: 'load-progress', loaded, total })
      }
    },
  }) as Promise<TokenClassificationPipeline>
  ner = await loading
  return ner
}

/** Trocea el texto en bloques de ~600 caracteres respetando líneas y frases (el modelo admite ~512 tokens). */
function chunks(text: string, max = 600): { offset: number; text: string }[] {
  const out: { offset: number; text: string }[] = []
  let start = 0
  while (start < text.length) {
    let end = Math.min(text.length, start + max)
    if (end < text.length) {
      const window = text.slice(start, end)
      const cut = Math.max(window.lastIndexOf('\n'), window.lastIndexOf('. '), window.lastIndexOf('; '))
      if (cut > max * 0.4) end = start + cut + 1
      else {
        const sp = window.lastIndexOf(' ')
        if (sp > max * 0.4) end = start + sp + 1
      }
    }
    const piece = text.slice(start, end)
    if (piece.trim()) out.push({ offset: start, text: piece })
    start = end
  }
  return out
}

interface Tok {
  entity: string
  score: number
  word: string
}

/** Sitúa cada token en el texto original y agrupa B-/I- en entidades con su posición. */
function toSpans(chunk: string, offset: number, toks: Tok[]): AiSpan[] {
  const spans: AiSpan[] = []
  let cursor = 0
  let cur: (AiSpan & { label: string }) | null = null
  const close = () => {
    if (cur) spans.push({ start: cur.start, end: cur.end, category: cur.category, score: cur.score })
    cur = null
  }
  for (const t of toks) {
    if (t.word.startsWith('[') && t.word.endsWith(']')) continue
    const sub = t.word.startsWith('##')
    const piece = sub ? t.word.slice(2) : t.word
    const idx = chunk.indexOf(piece, cursor)
    if (idx < 0) continue
    const start = idx
    const end = idx + piece.length
    cursor = end
    const [bio, label] = t.entity.includes('-') ? (t.entity.split('-') as [string, string]) : ['O', 'O']
    const cat = LABELS[label]
    const c = cur as (AiSpan & { label: string }) | null
    if (sub && c) {
      c.end = end + offset
      c.score = Math.min(c.score, t.score)
      continue
    }
    if (!cat || bio === 'O') {
      close()
      continue
    }
    const gap = c ? chunk.slice(c.end - offset, start) : ''
    if (c && c.label === label && bio === 'I' && gap.length <= 3 && !gap.includes('\n')) {
      c.end = end + offset
      c.score = Math.min(c.score, t.score)
    } else {
      close()
      cur = { start: start + offset, end: end + offset, category: cat, score: t.score, label }
    }
  }
  close()
  return spans
}

self.onmessage = async (e: MessageEvent<AiIn>) => {
  const msg = e.data
  try {
    if (msg.type === 'load') {
      await load(msg)
      post({ type: 'ready' })
    } else if (msg.type === 'run') {
      if (!ner) throw new Error('El modelo no está cargado')
      const parts = chunks(msg.text)
      const spans: AiSpan[] = []
      for (let i = 0; i < parts.length; i++) {
        const { offset, text } = parts[i]
        const toks = (await ner(text, { ignore_labels: [] })) as unknown as Tok[]
        spans.push(...toSpans(text, offset, toks))
        post({ type: 'run-progress', id: msg.id, done: i + 1, total: parts.length })
      }
      post({ type: 'result', id: msg.id, spans })
    }
  } catch (err) {
    post({ type: 'error', id: 'id' in msg ? msg.id : undefined, message: err instanceof Error ? err.message : String(err) })
  }
}
