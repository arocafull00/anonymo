/**
 * Detección tolerante a los errores típicos del OCR en DNI, NIE y emails («12345678Z» leído como «123456787»,
 * la «@» leída como «(D» o «©»). Solo se usa con texto que sale del OCR.
 *
 * Un DNI o NIE solo se acepta si, al deshacer las confusiones, la letra de control cuadra. La mención conserva
 * el texto tal y como lo leyó el OCR (es lo que hay que sustituir) y guarda en `fixed` la forma corregida,
 * que es la que se pone al restaurar.
 */
import type { Mention } from './types'
import { B, E } from './text'
import { dniValid, nieValid } from './validators'
import { DNI_CTX, NIE_CTX } from './patterns'

/** Caracteres que el OCR confunde con dígitos */
const AS_DIGIT: Record<string, string> = { O: '0', o: '0', Q: '0', D: '0', I: '1', l: '1', i: '1', '|': '1', Z: '2', z: '2', S: '5', s: '5', G: '6', B: '8', g: '9' }
/** Letras de control que el OCR suele leer como un dígito */
const AS_LETTER: Record<string, string> = { '7': 'ZT', '2': 'Z', '5': 'S', '8': 'B', '6': 'G', '0': 'DQ', '1': 'LT', '4': 'A', '9': 'G' }

const D = `[0-9${Object.keys(AS_DIGIT).join('').replace('|', '\\|')}]`
const F = '[0-9A-Za-z]'

const before = (text: string, start: number) => text.slice(Math.max(0, start - 30), start)
const toDigits = (s: string) => [...s].map((c) => AS_DIGIT[c] ?? c).join('')
const realDigits = (s: string) => s.replace(/\D/g, '').length
const finals = (c: string) => (/\d/.test(c) ? [...(AS_LETTER[c] ?? '')] : [c.toUpperCase()])

function dniMentions(text: string): Mention[] {
  const out: Mention[] = []
  const re = new RegExp(`${B}(${D}{1,2}\\.?${D}{3}\\.?${D}{3})[ -]?(${F})${E}`, 'gu')
  for (const m of text.matchAll(re)) {
    const raw = m[0]
    const body = m[1].replace(/\./g, '')
    if (realDigits(body) < 6) continue
    if (dniValid(raw)) continue // bien leído: ya lo detectan los patrones normales
    // Un número de 8 o 9 cifras sin más puede ser un teléfono o una referencia: solo con «DNI», «NIF»… delante
    if (/^\d+$/.test(body + m[2]) && !DNI_CTX.test(before(text, m.index!))) continue
    const digits = toDigits(body).padStart(8, '0')
    const letter = finals(m[2]).find((l) => dniValid(digits + l))
    if (letter) out.push({ start: m.index!, end: m.index! + raw.length, text: raw, category: 'DNI', source: 'patron', fixed: digits + letter })
  }
  return out
}

function nieMentions(text: string, taken: Set<number>): Mention[] {
  const out: Mention[] = []
  const re = new RegExp(`${B}([XxYyZz×2])[ -]?(${D}{7})[ -]?(${F})${E}`, 'gu')
  for (const m of text.matchAll(re)) {
    if (taken.has(m.index!)) continue
    const raw = m[0]
    if (nieValid(raw) || realDigits(m[2]) < 5) continue
    if (/^\d+$/.test(m[1] + m[2] + m[3]) && !(NIE_CTX.test(before(text, m.index!)) || DNI_CTX.test(before(text, m.index!)))) continue
    const first = m[1] === '×' ? 'X' : m[1] === '2' ? 'Z' : m[1].toUpperCase()
    const digits = toDigits(m[2])
    const letter = finals(m[3]).find((l) => nieValid(first + digits + l))
    if (letter) out.push({ start: m.index!, end: m.index! + raw.length, text: raw, category: 'NIE', source: 'patron', fixed: first + digits + letter })
  }
  return out
}

/** «@» mal leída: «(D», «(d», «©», «®», «(a)», «(@)» o con espacios alrededor */
const AT = String.raw`(?:\(D|\(d|\(@\)|\(a\)|\(©\)|©|®|\s@\s?|@\s)`

function emailMentions(text: string): Mention[] {
  const out: Mention[] = []
  const re = new RegExp(`${B}([\\p{L}\\p{N}._%+-]+)${AT}([\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)*\\.\\p{L}{2,})${E}`, 'gu')
  for (const m of text.matchAll(re)) {
    if (!/\p{L}/u.test(m[1])) continue
    out.push({ start: m.index!, end: m.index! + m[0].length, text: m[0], category: 'EMAIL', source: 'patron', fixed: `${m[1]}@${m[2]}` })
  }
  return out
}

export function detectOcrErrors(text: string): Mention[] {
  const dni = dniMentions(text)
  return [...dni, ...nieMentions(text, new Set(dni.map((m) => m.start))), ...emailMentions(text)]
}
