import JSZip from 'jszip'
import type { Hit } from '@/core/matcher'
import { applyToNodes, byTag, cleanCoreProps, getCustomProp, parseXml, serializeXml, SESSION_PROP, setCustomProp, zipToBlob } from './ooxml'

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const PART_RE = /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/
export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const partOrder = (p: string) => (p.includes('document') ? 0 : p.includes('header') ? 1 : p.includes('footer') ? 2 : p.includes('footnotes') ? 3 : p.includes('endnotes') ? 4 : 5)

function partsOf(zip: JSZip) {
  return Object.keys(zip.files)
    .filter((f) => PART_RE.test(f))
    .sort((a, b) => partOrder(a) - partOrder(b) || a.localeCompare(b))
}

/** Nodos de texto de un párrafo en orden de documento (texto normal y texto borrado del control de cambios). */
function textNodes(p: Element): Element[] {
  const out: Element[] = []
  const walk = (n: Node) => {
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType !== 1) continue
      const el = c as Element
      if (el.namespaceURI === W && (el.localName === 't' || el.localName === 'delText')) out.push(el)
      else if (!(el.namespaceURI === W && el.localName === 'p')) walk(el)
    }
  }
  walk(p)
  return out
}

/** Párrafos de primer nivel (los de dentro de cuadros de texto se recorren aparte). */
const paragraphs = (doc: Document) => byTag(doc, W, 'p')

export async function readDocx(buffer: ArrayBuffer): Promise<{ text: string; sessionId?: string }> {
  const zip = await JSZip.loadAsync(buffer)
  const chunks: string[] = []
  for (const part of partsOf(zip)) {
    const doc = parseXml(await zip.file(part)!.async('string'))
    const lines = paragraphs(doc).map((p) => textNodes(p).map((n) => n.textContent ?? '').join(''))
    const body = lines.join('\n').trim()
    if (body) chunks.push(body)
  }
  return { text: chunks.join('\n\n'), sessionId: await getCustomProp(zip, SESSION_PROP) }
}

export interface TransformOptions {
  /** Identificador de sesión a guardar en el documento; null lo borra */
  sessionId?: string | null
  cleanMetadata?: boolean
}

/** Aplica las sustituciones a todo el documento y devuelve el nuevo .docx */
export async function transformDocx(buffer: ArrayBuffer, find: (t: string) => Hit[], opts: TransformOptions = {}): Promise<Blob> {
  const zip = await JSZip.loadAsync(buffer)
  for (const part of partsOf(zip)) {
    const doc = parseXml(await zip.file(part)!.async('string'))
    for (const p of paragraphs(doc)) {
      const nodes = textNodes(p)
      if (!nodes.length) continue
      applyToNodes(nodes, find(nodes.map((n) => n.textContent ?? '').join('')), W)
    }
    if (opts.cleanMetadata) {
      for (const el of Array.from(doc.getElementsByTagName('*'))) {
        if (el.hasAttributeNS(W, 'author')) el.setAttributeNS(W, 'w:author', 'Autor')
        if (el.hasAttributeNS(W, 'initials')) el.setAttributeNS(W, 'w:initials', 'A')
      }
    }
    zip.file(part, serializeXml(doc))
  }
  if (opts.cleanMetadata) {
    await cleanCoreProps(zip, find)
    // people.xml guarda nombres y cuentas de quienes comentaron o editaron
    if (zip.file('word/people.xml')) {
      const doc = parseXml(await zip.file('word/people.xml')!.async('string'))
      for (const el of Array.from(doc.getElementsByTagName('*'))) {
        for (const attr of ['w15:author', 'w15:userId']) if (el.hasAttribute(attr)) el.setAttribute(attr, 'Autor')
      }
      zip.file('word/people.xml', serializeXml(doc))
    }
  }
  if (opts.sessionId !== undefined) await setCustomProp(zip, SESSION_PROP, opts.sessionId)
  return zipToBlob(zip, DOCX_MIME)
}
