/** Utilidades de texto compartidas por el motor. */

/** No hay letra ni número justo antes / justo después (sirve con tildes y ñ, a diferencia de \b). */
export const B = '(?<![\\p{L}\\p{N}])'
export const E = '(?![\\p{L}\\p{N}])'

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const stripAccents = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '')

/** Minúsculas, sin tildes y con los espacios colapsados. */
export const norm = (s: string) => stripAccents(s).toLowerCase().replace(/\s+/g, ' ').trim()

/** Solo letras y números en mayúscula (para comparar identificadores escritos de formas distintas). */
export const alnum = (s: string) => stripAccents(s).toUpperCase().replace(/[^A-Z0-9]/g, '')

/** Convierte una palabra en una expresión que acepta mayúsculas y minúsculas en cada letra: clínica → [cC][lL][íÍ]… */
export function ci(word: string): string {
  let out = ''
  for (const ch of word) {
    const lo = ch.toLowerCase()
    const up = ch.toUpperCase()
    if (lo !== up) out += `[${lo}${up}]`
    else if (/\s/.test(ch)) out += '\\s+'
    else out += escapeRe(ch)
  }
  return out
}

/** Alternativa de varias palabras sin distinguir mayúsculas. */
export const ciAny = (words: string[]) => `(?:${words.map(ci).join('|')})`

export const isUpperWord = (w: string) => w === w.toUpperCase() && w !== w.toLowerCase()

/** Primera letra en mayúscula, resto en minúscula (respeta guiones: maría-josé → María-José). */
export const titleCase = (s: string) =>
  s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, l: string) => sep + l.toUpperCase())

/** Recorta espacios y signos de puntuación sueltos de los extremos, devolviendo los nuevos límites. */
export function trimSpan(text: string, start: number, end: number, keepTrailingDot = false) {
  const lead = /[\s,;:()«»"'“”‘’·\-–—]/
  const trail = keepTrailingDot ? /[\s,;:()«»"'“”‘’·\-–—]/ : /[\s,;:.()«»"'“”‘’·\-–—]/
  while (start < end && lead.test(text[start])) start++
  while (end > start && trail.test(text[end - 1])) end--
  return { start, end }
}

let counter = 0
export const uid = (prefix = 'e') =>
  `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`
