export interface AiSpan {
  start: number
  end: number
  category: 'PERSONA' | 'ORGANIZACION' | 'LUGAR'
  score: number
}

export type AiIn =
  | { type: 'load'; modelId: string; modelHost: string }
  | { type: 'run'; id: string; text: string }

export type AiOut =
  | { type: 'load-progress'; loaded: number; total: number }
  | { type: 'ready' }
  | { type: 'run-progress'; id: string; done: number; total: number }
  | { type: 'result'; id: string; spans: AiSpan[] }
  | { type: 'error'; id?: string; message: string }
