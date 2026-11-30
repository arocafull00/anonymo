/**
 * Búsqueda y sustitución de entidades en un texto, en las dos direcciones:
 * - anonimizar: variantes reales → [ETIQUETA]
 * - restaurar:  [ETIQUETA] (o «Persona 1», «PERSONA_1»…) → texto real
 */
import type { Entity } from './types'
import { escapeRe } from './text'

export interface Hit {
  start: number
  end: number
  entityId: string
  /** Texto por el que se sustituye */
  to: string
}

export interface Matcher {
  find(text: string): Hit[]
  replace(text: string): string
}

const collapse = (s: string) => s.replace(/\s+/g, ' ')

export const bracket = (token: string) => `[${token}]`

function compile(alternatives: string[], flags: string, boundaryBefore: string, boundaryAfter: string) {
  if (!alternatives.length) return null
  return new RegExp(`${boundaryBefore}(?:${alternatives.join('|')})${boundaryAfter}`, flags)
}

function applyHits(text: string, hits: Hit[]): string {
  let out = ''
  let last = 0
  for (const h of hits) {
    out += text.slice(last, h.start) + h.to
    last = h.end
  }
  return out + text.slice(last)
}

/** Anonimizar: busca cada variante tal cual o en MAYÚSCULAS, sin importar los espacios entre palabras. */
export function anonymizer(entities: Entity[]): Matcher {
  const map = new Map<string, Entity>()
  const alts: string[] = []
  const forms: { form: string; e: Entity }[] = []
  for (const e of entities) {
    if (!e.enabled) continue
    for (const v of e.variants) {
      const t = v.trim()
      if (!t) continue
      forms.push({ form: t, e })
      if (t.toUpperCase() !== t) forms.push({ form: t.toUpperCase(), e })
    }
  }
  forms.sort((a, b) => b.form.length - a.form.length)
  for (const { form, e } of forms) {
    const key = collapse(form)
    if (map.has(key)) continue
    map.set(key, e)
    alts.push(escapeRe(form).replace(/\s+/g, '\\s+'))
  }
  const re = compile(alts, 'gu', '(?<![\\p{L}\\p{N}])', '(?![\\p{L}\\p{N}])')
  const find = (text: string): Hit[] => {
    if (!re) return []
    const hits: Hit[] = []
    for (const m of text.matchAll(re)) {
      const e = map.get(collapse(m[0]))
      if (e) hits.push({ start: m.index!, end: m.index! + m[0].length, entityId: e.id, to: bracket(e.token) })
    }
    return hits
  }
  return { find, replace: (text) => applyHits(text, find(text)) }
}

const tokenKey = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')

/** Restaurar: acepta la etiqueta con o sin corchetes, con espacios o guiones y en cualquier combinación de mayúsculas. */
export function restorer(entities: Entity[]): Matcher {
  const map = new Map<string, Entity>()
  const alts: string[] = []
  for (const e of [...entities].sort((a, b) => b.token.length - a.token.length)) {
    const key = tokenKey(e.token)
    if (map.has(key)) continue
    map.set(key, e)
    const body = e.token
      .split(/_+/)
      .filter(Boolean)
      .map((p) => escapeRe(p))
      .join('[\\s_-]*')
    alts.push(`\\[\\s*${body}\\s*\\]|${body}(?![\\p{L}])`)
  }
  const re = compile(alts, 'giu', '(?<![\\p{L}\\p{N}_])', '(?![\\p{N}])')
  const find = (text: string): Hit[] => {
    if (!re) return []
    const hits: Hit[] = []
    for (const m of text.matchAll(re)) {
      // Sin corchetes solo se acepta si empieza en mayúscula («Persona 1», «PERSONA_1»), no «persona 1» en medio de una frase
      if (m[0][0] !== '[' && m[0][0] === m[0][0].toLowerCase()) continue
      const e = map.get(tokenKey(m[0]))
      if (e) hits.push({ start: m.index!, end: m.index! + m[0].length, entityId: e.id, to: e.restoreAs })
    }
    return hits
  }
  return { find, replace: (text) => applyHits(text, find(text)) }
}

/** Etiquetas entre corchetes que siguen en el texto después de restaurar (la IA pudo inventarlas o cambiarlas). */
export function unknownTokens(text: string): string[] {
  const found = text.match(/\[\s*[A-ZÁÉÍÓÚÑ]+(?:[_ -][A-ZÁÉÍÓÚÑ]+)*[_ -]?\d+(?:[_ -][A-ZÁÉÍÓÚÑ]+[_ -]?\d+)?\s*\]/gu) ?? []
  return [...new Set(found)]
}

/** Cuántas etiquetas de una sesión aparecen en un texto (para adivinar a qué sesión pertenece). */
export function countTokens(text: string, entities: Entity[]): number {
  return restorer(entities).find(text).length
}
