import type { Category, Mention } from '@/core/types'
import { categoryFromHeader } from '@/core/rules'

const LEGAL_FORM = /(?:^|\s|,)(?:S\.?\s?L\.?(?:\s?U\.?)?|S\.?\s?A\.?(?:\s?U\.?)?|SLU|SAU|S\.?\s?Coop\.?|C\.?\s?B\.?)\s*$/i

function detectDelimiter(firstLine: string): string {
  const counts = [';', ',', '\t', '|'].map((d) => [d, firstLine.split(d).length] as const)
  return counts.sort((a, b) => b[1] - a[1])[0][0]
}

interface Cell {
  start: number
  end: number
  value: string
}

/** Recorre el CSV respetando comillas y devuelve cada celda con su posición en el texto original. */
function parse(text: string, delim: string): Cell[][] {
  const rows: Cell[][] = []
  let row: Cell[] = []
  let i = 0
  while (i <= text.length) {
    let start = i
    let end: number
    let value: string
    if (text[i] === '"') {
      let j = i + 1
      let v = ''
      while (j < text.length) {
        if (text[j] === '"' && text[j + 1] === '"') {
          v += '"'
          j += 2
        } else if (text[j] === '"') break
        else v += text[j++]
      }
      start = i + 1
      end = j
      value = v
      i = j + 1
    } else {
      let j = i
      while (j < text.length && text[j] !== delim && text[j] !== '\n' && text[j] !== '\r') j++
      end = j
      value = text.slice(i, j)
      i = j
    }
    row.push({ start, end, value })
    if (text[i] === delim) {
      i++
      continue
    }
    rows.push(row)
    row = []
    if (text[i] === '\r') i++
    if (text[i] === '\n') i++
    if (i >= text.length) break
  }
  return rows
}

/** Menciones por columna a partir de las cabeceras del CSV (el texto se anonimiza tal cual, sin perder el formato). */
export function csvColumns(text: string): Mention[] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const rows = parse(text, detectDelimiter(firstLine))
  if (rows.length < 2) return []
  const headers = rows[0].map((c) => categoryFromHeader(c.value))
  const out: Mention[] = []
  for (const row of rows.slice(1)) {
    row.forEach((c, i) => {
      const cat = headers[i]
      const v = c.value.trim()
      if (!cat || !v) return
      if (['PERSONA', 'ORGANIZACION', 'LUGAR'].includes(cat) && !/\p{L}/u.test(v)) return
      const lead = c.value.length - c.value.trimStart().length
      // Las comillas dobles escapadas cambian la longitud: solo se usan celdas cuyo texto coincide con el original
      if (text.slice(c.start + lead, c.start + lead + v.length) !== v) return
      const category: Category = cat === 'PERSONA' && LEGAL_FORM.test(v) ? 'ORGANIZACION' : cat
      out.push({ start: c.start + lead, end: c.start + lead + v.length, text: v, category, source: 'columna' })
    })
  }
  return out
}
