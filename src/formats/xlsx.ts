import JSZip from 'jszip'
import type { Hit } from '@/core/matcher'
import type { Category, Mention } from '@/core/types'
import { categoryFromHeader } from '@/core/rules'
import { applyToNodes, byTag, cleanCoreProps, getCustomProp, parseXml, serializeXml, SESSION_PROP, setCustomProp, zipToBlob } from './ooxml'

const S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const colOf = (ref: string) => ref.replace(/\d+/g, '')
const LEGAL_FORM = /(?:^|\s|,)(?:S\.?\s?L\.?(?:\s?U\.?)?|S\.?\s?A\.?(?:\s?U\.?)?|SLU|SAU|S\.?\s?Coop\.?|C\.?\s?B\.?)\s*$/i

async function sheetPaths(zip: JSZip): Promise<{ name: string; path: string }[]> {
  const wb = parseXml(await zip.file('xl/workbook.xml')!.async('string'))
  const relsXml = await zip.file('xl/_rels/workbook.xml.rels')?.async('string')
  const rels = relsXml ? parseXml(relsXml) : null
  const targets = new Map<string, string>()
  if (rels) for (const r of Array.from(rels.getElementsByTagName('Relationship'))) targets.set(r.getAttribute('Id')!, r.getAttribute('Target')!)
  return byTag(wb, S, 'sheet').map((s, i) => {
    const rid = s.getAttributeNS(R, 'id') ?? ''
    const target = targets.get(rid) ?? `worksheets/sheet${i + 1}.xml`
    return { name: s.getAttribute('name') ?? `Hoja ${i + 1}`, path: target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}` }
  })
}

async function sharedStrings(zip: JSZip): Promise<string[]> {
  const f = zip.file('xl/sharedStrings.xml')
  if (!f) return []
  const doc = parseXml(await f.async('string'))
  return byTag(doc, S, 'si').map((si) => byTag(si, S, 't').map((t) => t.textContent ?? '').join(''))
}

function cellValue(c: Element, shared: string[]): { value: string; isText: boolean } {
  const t = c.getAttribute('t')
  if (t === 's') return { value: shared[Number(byTag(c, S, 'v')[0]?.textContent ?? -1)] ?? '', isText: true }
  if (t === 'inlineStr') return { value: byTag(c, S, 't').map((x) => x.textContent ?? '').join(''), isText: true }
  return { value: byTag(c, S, 'v')[0]?.textContent ?? '', isText: t === 'str' }
}

/**
 * Lee el Excel como texto (una línea por fila, celdas separadas por tabulador) y, si la primera fila
 * tiene cabeceras reconocibles («CIF», «Deudor», «Email»…), marca todas las celdas de esa columna.
 */
export async function readXlsx(buffer: ArrayBuffer): Promise<{ text: string; columns: Mention[]; sessionId?: string }> {
  const zip = await JSZip.loadAsync(buffer)
  const shared = await sharedStrings(zip)
  let text = ''
  const columns: Mention[] = []
  for (const { name, path } of await sheetPaths(zip)) {
    const f = zip.file(path)
    if (!f) continue
    const doc = parseXml(await f.async('string'))
    text += `${name}\n`
    let headers: Map<string, Category> | null = null
    for (const row of byTag(doc, S, 'row')) {
      const cells = byTag(row, S, 'c')
      const rowParts: string[] = []
      const rowMentions: Mention[] = []
      let offset = text.length
      for (const c of cells) {
        const { value } = cellValue(c, shared)
        if (rowParts.length) offset += 1
        const col = colOf(c.getAttribute('r') ?? '')
        const cat = headers?.get(col)
        if (cat && value.trim() && !(['PERSONA', 'ORGANIZACION', 'LUGAR'].includes(cat) && !/\p{L}/u.test(value))) {
          const category: Category = cat === 'PERSONA' && LEGAL_FORM.test(value) ? 'ORGANIZACION' : cat
          const lead = value.length - value.trimStart().length
          rowMentions.push({ start: offset + lead, end: offset + lead + value.trim().length, text: value.trim(), category, source: 'columna' })
        }
        rowParts.push(value)
        offset += value.length
      }
      if (!headers) {
        const h = new Map<string, Category>()
        cells.forEach((c) => {
          const cat = categoryFromHeader(cellValue(c, shared).value)
          if (cat) h.set(colOf(c.getAttribute('r') ?? ''), cat)
        })
        if (rowParts.some((p) => p.trim())) headers = h
      }
      columns.push(...rowMentions)
      text += rowParts.join('\t') + '\n'
    }
    text += '\n'
  }
  return { text: text.trimEnd(), columns, sessionId: await getCustomProp(zip, SESSION_PROP) }
}

export async function transformXlsx(
  buffer: ArrayBuffer,
  find: (t: string) => Hit[],
  opts: { sessionId?: string | null; cleanMetadata?: boolean } = {},
): Promise<Blob> {
  const zip = await JSZip.loadAsync(buffer)
  // Textos compartidos
  const ss = zip.file('xl/sharedStrings.xml')
  if (ss) {
    const doc = parseXml(await ss.async('string'))
    for (const si of byTag(doc, S, 'si')) {
      const ts = byTag(si, S, 't')
      applyToNodes(ts, find(ts.map((t) => t.textContent ?? '').join('')))
    }
    zip.file('xl/sharedStrings.xml', serializeXml(doc))
  }
  for (const { path } of await sheetPaths(zip)) {
    const f = zip.file(path)
    if (!f) continue
    const doc = parseXml(await f.async('string'))
    for (const c of byTag(doc, S, 'c')) {
      const t = c.getAttribute('t')
      if (t === 'inlineStr') {
        const ts = byTag(c, S, 't')
        applyToNodes(ts, find(ts.map((x) => x.textContent ?? '').join('')))
      } else if (!t || t === 'n') {
        // Números que son datos (teléfono, cuenta…) guardados como número: se convierten en texto con la etiqueta
        const v = byTag(c, S, 'v')[0]
        if (!v || byTag(c, S, 'f').length) continue
        const value = v.textContent ?? ''
        const hits = find(value)
        if (hits.length === 1 && hits[0].start === 0 && hits[0].end === value.length) {
          c.removeChild(v)
          c.setAttribute('t', 'inlineStr')
          const is = doc.createElementNS(S, 'is')
          const tt = doc.createElementNS(S, 't')
          tt.textContent = hits[0].to
          is.appendChild(tt)
          c.appendChild(is)
        }
      }
    }
    zip.file(path, serializeXml(doc))
  }
  // Comentarios de celda
  for (const name of Object.keys(zip.files).filter((n) => /^xl\/comments\d*\.xml$/.test(n))) {
    const doc = parseXml(await zip.file(name)!.async('string'))
    for (const text of byTag(doc, S, 'text')) {
      const ts = byTag(text, S, 't')
      applyToNodes(ts, find(ts.map((x) => x.textContent ?? '').join('')))
    }
    if (opts.cleanMetadata) for (const a of byTag(doc, S, 'author')) a.textContent = 'Autor'
    zip.file(name, serializeXml(doc))
  }
  if (opts.cleanMetadata) await cleanCoreProps(zip, find)
  if (opts.sessionId !== undefined) await setCustomProp(zip, SESSION_PROP, opts.sessionId)
  return zipToBlob(zip, XLSX_MIME)
}
