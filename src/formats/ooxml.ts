/**
 * Utilidades comunes para Word (.docx) y Excel (.xlsx): ambos son un ZIP con XML dentro.
 * Se modifica solo el texto de los nodos, así que el formato queda intacto.
 */
import JSZip from 'jszip'
import type { Hit } from '@/core/matcher'

export const SESSION_PROP = 'AnonymoSession'

export const parseXml = (xml: string) => new DOMParser().parseFromString(xml, 'application/xml')
export const serializeXml = (doc: Document) => new XMLSerializer().serializeToString(doc)

export const byTag = (root: Document | Element, ns: string, name: string) => Array.from(root.getElementsByTagNameNS(ns, name))

/**
 * Aplica sustituciones sobre una secuencia de nodos de texto que forman una unidad (un párrafo, una celda).
 * Un mismo dato puede estar repartido entre varios nodos («Jaime Gar» + «cía López» con distinto formato):
 * el texto nuevo va en el primer nodo y se vacía la parte correspondiente de los siguientes.
 */
export function applyToNodes(nodes: Element[], hits: Hit[], preserveNs?: string): number {
  const starts: number[] = []
  let acc = 0
  for (const n of nodes) {
    starts.push(acc)
    acc += (n.textContent ?? '').length
  }
  for (const h of [...hits].reverse()) {
    let placed = false
    nodes.forEach((n, i) => {
      const t = n.textContent ?? ''
      const s = starts[i]
      const e = s + t.length
      if (e <= h.start || s >= h.end) return
      const a = Math.max(0, h.start - s)
      const b = Math.min(t.length, h.end - s)
      const repl = !placed && h.start >= s ? h.to : ''
      if (h.start >= s) placed = true
      n.textContent = t.slice(0, a) + repl + t.slice(b)
      if (preserveNs && n.namespaceURI === preserveNs) n.setAttribute('xml:space', 'preserve')
    })
  }
  return hits.length
}

/** Metadatos del documento: se quita el autor y se anonimiza el título, asunto y palabras clave. */
export async function cleanCoreProps(zip: JSZip, find: (t: string) => Hit[]) {
  const f = zip.file('docProps/core.xml')
  if (!f) return
  const doc = parseXml(await f.async('string'))
  for (const el of Array.from(doc.documentElement.children)) {
    if (el.localName === 'creator' || el.localName === 'lastModifiedBy') el.textContent = 'Anonymo'
    else if (['title', 'subject', 'description', 'keywords', 'category'].includes(el.localName)) applyToNodes([el], find(el.textContent ?? ''))
  }
  zip.file('docProps/core.xml', serializeXml(doc))
  const app = zip.file('docProps/app.xml')
  if (app) {
    const a = parseXml(await app.async('string'))
    for (const el of Array.from(a.documentElement.children)) if (el.localName === 'Company' || el.localName === 'Manager') el.textContent = ''
    zip.file('docProps/app.xml', serializeXml(a))
  }
}

const CP_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/custom-properties'
const VT_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes'
const CP_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties'

/** Guarda (o borra, con value = null) una propiedad personalizada del documento. */
export async function setCustomProp(zip: JSZip, name: string, value: string | null) {
  const existing = await zip.file('docProps/custom.xml')?.async('string')
  if (!existing && value === null) return
  const doc = parseXml(existing ?? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="${CP_NS}" xmlns:vt="${VT_NS}"></Properties>`)
  const props = byTag(doc, CP_NS, 'property')
  for (const p of props) if (p.getAttribute('name') === name) p.parentNode?.removeChild(p)
  if (value !== null) {
    const pid = Math.max(1, ...props.map((p) => Number(p.getAttribute('pid')) || 1)) + 1
    const prop = doc.createElementNS(CP_NS, 'property')
    prop.setAttribute('fmtid', '{D5CDD505-2E9C-101B-9397-08002B2CF9AE}')
    prop.setAttribute('pid', String(pid))
    prop.setAttribute('name', name)
    const v = doc.createElementNS(VT_NS, 'vt:lpwstr')
    v.textContent = value
    prop.appendChild(v)
    doc.documentElement.appendChild(prop)
  }
  zip.file('docProps/custom.xml', serializeXml(doc))
  let ct = await zip.file('[Content_Types].xml')!.async('string')
  if (!ct.includes('/docProps/custom.xml'))
    ct = ct.replace('</Types>', '<Override PartName="/docProps/custom.xml" ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml"/></Types>')
  zip.file('[Content_Types].xml', ct)
  let rels = await zip.file('_rels/.rels')!.async('string')
  if (!rels.includes(CP_REL)) rels = rels.replace('</Relationships>', `<Relationship Id="rIdAnonymo1" Type="${CP_REL}" Target="docProps/custom.xml"/></Relationships>`)
  zip.file('_rels/.rels', rels)
}

export async function getCustomProp(zip: JSZip, name: string): Promise<string | undefined> {
  const xml = await zip.file('docProps/custom.xml')?.async('string')
  if (!xml) return undefined
  const doc = parseXml(xml)
  for (const p of byTag(doc, CP_NS, 'property')) if (p.getAttribute('name') === name) return p.textContent?.trim() || undefined
  return undefined
}

export const zipToBlob = (zip: JSZip, mime: string) => zip.generateAsync({ type: 'blob', mimeType: mime, compression: 'DEFLATE' })
