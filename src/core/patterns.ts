/**
 * Detectores de datos con formato fijo (DNI, IBAN, teléfonos…).
 * Cada detector devuelve menciones con su posición exacta en el texto.
 */
import type { Category, Mention } from './types'
import { B, E, ci, ciAny } from './text'
import { cifValid, dateValid, dniValid, ibanValid, IBAN_LENGTHS, luhnValid, nieValid, nssValid } from './validators'

type Detector = (text: string) => Mention[]

interface RegexDetector {
  category: Category
  re: RegExp
  /** Grupo de captura que contiene el dato (0 = toda la coincidencia) */
  group?: number
  /** Devuelve false para descartar, o una categoría distinta para reclasificar */
  check?: (value: string, ctx: { text: string; start: number; end: number }) => boolean | Category
}

const before = (text: string, start: number, n: number) => text.slice(Math.max(0, start - n), start)

function runRegex(d: RegexDetector): Detector {
  return (text) => {
    const out: Mention[] = []
    d.re.lastIndex = 0
    for (const m of text.matchAll(d.re)) {
      const g = d.group ?? 0
      const value = m[g]
      if (!value) continue
      const start = m.index! + (g ? m[0].indexOf(value) : 0)
      const end = start + value.length
      const res = d.check ? d.check(value, { text, start, end }) : true
      if (res === false) continue
      out.push({ start, end, text: value, category: res === true ? d.category : res, source: 'patron' })
    }
    return out
  }
}

const ctx = (words: string[]) => new RegExp(`(?:${words.join('|')})`, 'i')
export const DNI_CTX = ctx(['d\\.?\\s?n\\.?\\s?i', 'n\\.?\\s?i\\.?\\s?f', 'documento', 'identidad'])
export const NIE_CTX = ctx(['n\\.?\\s?i\\.?\\s?e', 'extranjer'])
const CIF_CTX = ctx(['c\\.?\\s?i\\.?\\s?f', 'n\\.?\\s?i\\.?\\s?f', 'fiscal'])
const NSS_CTX = ctx(['seguridad social', 'n\\.?\\s?s\\.?\\s?s', 'n\\.?\\s?u\\.?\\s?s\\.?\\s?s', 'afiliaci'])
const BIRTH_CTX = ctx(['naci(?:miento|d[oa])', 'f\\.?\\s?nac', 'fecha de nac', 'cumpleaños', 'edad:'])

const MONTHS = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre'

/** IBAN: se recorre carácter a carácter para cortar exactamente en la longitud del país. */
const ibanDetector: Detector = (text) => {
  const out: Mention[] = []
  const re = new RegExp(`${B}([A-Z]{2})(\\d{2})(?=[ ]?[A-Z0-9])`, 'gu')
  for (const m of text.matchAll(re)) {
    const start = m.index!
    const len = IBAN_LENGTHS[m[1]] ?? 34
    let i = start
    let count = 0
    let lastEnd = start
    while (i < text.length && count < len) {
      const ch = text[i]
      if (/[A-Z0-9]/.test(ch)) {
        count++
        lastEnd = i + 1
      } else if (ch === ' ' && /[A-Z0-9]/.test(text[i + 1] ?? '') && text[i - 1] !== ' ') {
        // un espacio simple entre grupos
      } else break
      i++
    }
    const value = text.slice(start, lastEnd)
    if (/[\p{L}\p{N}]/u.test(text[lastEnd] ?? '')) continue
    if (ibanValid(value)) out.push({ start, end: lastEnd, text: value, category: 'IBAN', source: 'patron' })
  }
  return out
}

const REGEX_DETECTORS: RegexDetector[] = [
  {
    category: 'EMAIL',
    re: new RegExp(`${B}[\\p{L}\\p{N}._%+-]+@[\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)*\\.\\p{L}{2,}${E}`, 'gu'),
  },
  {
    category: 'URL',
    re: /(?:https?:\/\/|www\.)[^\s<>"'()[\]{}]+[^\s<>"'()[\]{}.,;:!?]/giu,
  },
  // Cuenta antigua (CCC) de 20 dígitos: 2100 0418 45 0200051332
  { category: 'IBAN', re: new RegExp(`${B}\\d{4}[ -]?\\d{4}[ -]?\\d{2}[ -]?\\d{10}${E}`, 'gu') },
  {
    category: 'TARJETA',
    re: new RegExp(`${B}\\d(?:[ -]?\\d){12,18}${E}`, 'gu'),
    check: (v) => luhnValid(v) && !/^0/.test(v),
  },
  {
    category: 'DNI',
    re: new RegExp(`${B}\\d{1,2}\\.?\\d{3}\\.?\\d{3}[ -]?[A-Za-z]${E}`, 'gu'),
    check: (v, c) => {
      const digits = v.replace(/\D/g, '').padStart(8, '0')
      const letter = v.slice(-1)
      return dniValid(digits + letter) || DNI_CTX.test(before(c.text, c.start, 30))
    },
  },
  {
    category: 'NIE',
    re: new RegExp(`${B}[XYZxyz][ -]?\\d{7}[ -]?[A-Za-z]${E}`, 'gu'),
    check: (v, c) => nieValid(v) || NIE_CTX.test(before(c.text, c.start, 30)) || DNI_CTX.test(before(c.text, c.start, 30)),
  },
  {
    category: 'CIF',
    re: new RegExp(`${B}[ABCDEFGHJNPQRSUVW][ -]?\\d{7}[ -]?[0-9A-J]${E}`, 'gu'),
    check: (v, c) => cifValid(v) || CIF_CTX.test(before(c.text, c.start, 30)),
  },
  {
    category: 'NSS',
    re: new RegExp(`${B}\\d{2}[ /-]?\\d{7,8}[ /-]?\\d{2}${E}`, 'gu'),
    check: (v, c) => nssValid(v) || NSS_CTX.test(before(c.text, c.start, 40)),
  },
  {
    category: 'TELEFONO',
    re: new RegExp(`(?<![\\p{L}\\p{N}+])(?:\\+|00)\\s?(?:34|[1-9]\\d{0,2})[\\s.-]?(?:\\(?\\d\\)?[\\s.-]?){7,11}\\d${E}`, 'gu'),
    check: (v) => {
      const d = v.replace(/\D/g, '').replace(/^00/, '')
      if (d.startsWith('34')) return /^34[6789]\d{8}$/.test(d)
      return d.length >= 9 && d.length <= 14
    },
  },
  { category: 'TELEFONO', re: new RegExp(`(?<![\\p{L}\\p{N}+/.,-])[6789](?:[ .-]?\\d){8}(?![\\p{L}\\p{N}/,-]|\\.\\d)`, 'gu') },
  {
    category: 'PASAPORTE',
    re: new RegExp(`${ci('pasaporte')}[^\\n\\d]{0,25}?${B}([A-Z]{2,3}\\d{6,7})${E}`, 'gu'),
    group: 1,
  },
  {
    category: 'TARJETA_SANITARIA',
    re: new RegExp(`${B}(?:CIP|C\\.I\\.P\\.|TSI|${ci('tarjeta sanitaria')}|${ci('tarjeta individual sanitaria')})[^\\n:]{0,25}?[:\\s]\\s*([A-Z0-9]{8,20})${E}`, 'gu'),
    group: 1,
    check: (v) => /\d/.test(v),
  },
  {
    category: 'HISTORIA_CLINICA',
    re: new RegExp(`${B}(?:NHC|N\\.\\s?H\\.\\s?C\\.|HC|${ci('historia clínica')}|${ci('historia clinica')}|${ci('nº de historia')})\\s*(?:n[ºo°]\\.?\\s*)?:?\\s*([A-Z]{0,3}-?\\d{3,12})${E}`, 'gu'),
    group: 1,
  },
  {
    category: 'COLEGIADO',
    re: new RegExp(`${ciAny(['colegiado', 'colegiada', 'col.'])}\\s*(?:n[ºo°]\\.?\\s*|${ci('número')}\\s*)?:?\\s*([A-Z]{1,3}-?\\d[\\d.]{1,8}\\d|\\d[\\d.]{1,8}\\d|\\d{2,})${E}`, 'gu'),
    group: 1,
  },
  {
    category: 'EXPEDIENTE',
    re: new RegExp(
      `${ciAny(['procedimiento', 'autos', 'recurso', 'expediente', 'expte.', 'exp.', 'rollo', 'diligencias', 'juicio', 'ejecución', 'ejecutoria', 'sumario', 'causa', 'ordinario', 'verbal', 'monitorio', 'concurso', 'sentencia', 'auto', 'P.O.', 'J.V.', 'D.P.', 'ETJ'])}[^\\n\\d]{0,40}?${B}(\\d{1,6}\\/\\d{2,4}(?:[-/]\\d{1,4})?)${E}`,
      'gu',
    ),
    group: 1,
  },
  {
    category: 'EXPEDIENTE',
    re: new RegExp(`${B}N\\.?\\s?I\\.?\\s?G\\.?\\s*:?\\s*(\\d[\\d ]{13,24}\\d)${E}`, 'gu'),
    group: 1,
  },
  {
    category: 'REFERENCIA',
    re: new RegExp(
      `${ciAny(['pagaré', 'pagare', 'factura', 'fra.', 'cheque', 'contrato', 'póliza', 'poliza', 'pedido', 'albarán', 'albaran', 'recibo', 'letra de cambio', 'préstamo', 'prestamo', 'referencia', 'ref.'])}\\s*(?:n[ºo°]\\.?\\s*|${ci('núm.')}\\s*|${ci('número')}\\s*)?:?\\s*${B}([A-Z]{0,4}[-/]?\\d[A-Z0-9/._-]{3,})${E}`,
      'gu',
    ),
    group: 1,
  },
  { category: 'MATRICULA', re: new RegExp(`${B}\\d{4}[ -]?[BCDFGHJKLMNPRSTVWXYZ]{3}${E}`, 'gu') },
  {
    category: 'IP',
    re: new RegExp(`${B}(?:\\d{1,3}\\.){3}\\d{1,3}${E}`, 'gu'),
    check: (v) => v.split('.').every((p) => Number(p) <= 255),
  },
  {
    category: 'CODIGO_POSTAL',
    re: new RegExp(`(?:${B}C\\.?\\s?P\\.?|${ci('código postal')}|${ci('codigo postal')})\\s*:?\\s*(\\d{5})${E}`, 'gu'),
    group: 1,
  },
  {
    category: 'FECHA',
    re: new RegExp(`${B}(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{4}|\\d{2})${E}`, 'gu'),
    check: (v, c) => {
      const [d, m, y] = v.split(/[/.-]/).map(Number)
      if (!dateValid(d, m, y)) return false
      return BIRTH_CTX.test(before(c.text, c.start, 40)) ? 'FECHA_NACIMIENTO' : true
    },
  },
  {
    category: 'FECHA',
    re: new RegExp(`${B}\\d{1,2}\\s+de\\s+${ciAny(MONTHS.split('|'))}(?:\\s+(?:de|del)\\s+\\d{4})?${E}`, 'gu'),
    check: (_v, c) => (BIRTH_CTX.test(before(c.text, c.start, 40)) ? 'FECHA_NACIMIENTO' : true),
  },
]

const DETECTORS: { categories: Category[]; run: Detector }[] = [
  { categories: ['IBAN'], run: ibanDetector },
  ...REGEX_DETECTORS.map((d) => ({ categories: d.check ? [d.category, 'FECHA_NACIMIENTO' as Category] : [d.category], run: runRegex(d) })),
]

/** Ejecuta todos los detectores de formato fijo. */
export function detectPatterns(text: string): Mention[] {
  return DETECTORS.flatMap((d) => d.run(text))
}
