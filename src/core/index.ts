import type { Category, Entity, ListTerm, Mention } from './types'
import { detectPatterns } from './patterns'
import { detectRules } from './rules'
import { buildEntities, cleanAiMentions, listMentions } from './entities'

export * from './types'
export * from './categories'
export * from './profiles'
export * from './matcher'
export { addManual, countOccurrences, buildEntities } from './entities'
export { categoryFromHeader } from './rules'

export interface AnalyzeOptions {
  categories: Category[]
  always?: ListTerm[]
  never?: string[]
  /** Menciones que vienen de fuera del texto plano: columnas de Excel/CSV o la IA local */
  extra?: Mention[]
  ai?: Mention[]
}

/** Detecta todos los datos sensibles de un texto y devuelve la tabla de correspondencias. */
export function analyze(text: string, opts: AnalyzeOptions): Entity[] {
  const mentions: Mention[] = [
    ...detectPatterns(text),
    ...detectRules(text),
    ...listMentions(text, opts.always ?? []),
    ...(opts.extra ?? []),
    ...cleanAiMentions(text, opts.ai ?? []),
  ]
  return buildEntities(text, mentions, { categories: new Set(opts.categories), never: opts.never, always: opts.always })
}
