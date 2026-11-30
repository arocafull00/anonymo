import type { Entity, Mention } from '@/core/types'
import { anonymizer, restorer } from '@/core/matcher'
import { readDocx, transformDocx, DOCX_MIME } from './docx'
import { readXlsx, transformXlsx, XLSX_MIME } from './xlsx'
import { csvColumns } from './csv'
import type { PdfReadProgress } from './pdf'

export type { PdfReadProgress }

export type DocKind = 'text' | 'markdown' | 'csv' | 'docx' | 'xlsx' | 'pdf'

export interface LoadedDoc {
  kind: DocKind
  name: string
  /** Texto plano para detectar y previsualizar */
  text: string
  /** Archivo original (Word/Excel) para reescribirlo conservando el formato */
  buffer?: ArrayBuffer
  /** Menciones que salen de la estructura (columnas con cabecera reconocible) */
  extra: Mention[]
  /** Identificador de sesión guardado dentro del archivo (Word/Excel anonimizados por Anonymo) */
  sessionId?: string
  /** Páginas de un PDF escaneado que se han leído con OCR */
  ocrPages?: number
}

export const ACCEPT = '.docx,.xlsx,.pdf,.txt,.md,.csv,.tsv,.json,.html,.xml,.log'
export const MAX_BYTES = 50 * 1024 * 1024

const ext = (name: string) => name.toLowerCase().split('.').pop() ?? ''
const base = (name: string) => name.replace(/\.[^.]+$/, '')

/** Decodifica texto en UTF-8 y, si no lo es, en Windows-1252 (habitual en CSV exportados desde Excel). */
export function decodeText(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^﻿/, '')
  } catch {
    return new TextDecoder('windows-1252').decode(buffer)
  }
}

export interface LoadOptions {
  /** Progreso del OCR de los PDF escaneados */
  onOcrProgress?: (p: PdfReadProgress) => void
}

export async function loadFile(file: File, opts: LoadOptions = {}): Promise<LoadedDoc> {
  if (file.size > MAX_BYTES) throw new Error('El archivo supera los 50 MB.')
  const buffer = await file.arrayBuffer()
  const e = ext(file.name)
  if (e === 'docx') {
    const { text, sessionId } = await readDocx(buffer)
    return { kind: 'docx', name: file.name, text, buffer, extra: [], sessionId }
  }
  if (e === 'xlsx') {
    const { text, columns, sessionId } = await readXlsx(buffer)
    return { kind: 'xlsx', name: file.name, text, buffer, extra: columns, sessionId }
  }
  if (e === 'pdf') {
    const { readPdf } = await import('./pdf')
    const { text, ocrPages } = await readPdf(buffer, opts.onOcrProgress)
    // En el texto del OCR se buscan también los DNI, NIE y emails mal leídos
    const extra = ocrPages ? (await import('@/core/ocr')).detectOcrErrors(text) : []
    return { kind: 'pdf', name: file.name, text, extra, ocrPages }
  }
  if (e === 'doc' || e === 'xls' || e === 'odt' || e === 'pages')
    throw new Error(`Los archivos .${e} no son compatibles. Guárdalo como .docx o .xlsx e inténtalo de nuevo.`)
  const text = decodeText(buffer)
  if (e === 'csv' || e === 'tsv') return { kind: 'csv', name: file.name, text, extra: csvColumns(text) }
  return { kind: e === 'md' ? 'markdown' : 'text', name: file.name, text, extra: [] }
}

export function textDoc(text: string, name = 'texto-pegado.txt'): LoadedDoc {
  return { kind: 'text', name, text, extra: [] }
}

export interface Output {
  blob: Blob
  filename: string
  text: string
}

const TEXT_MIME: Record<string, string> = { text: 'text/plain', markdown: 'text/markdown', csv: 'text/csv', pdf: 'text/plain' }

function outputName(doc: LoadedDoc, suffix: string): string {
  if (doc.kind === 'pdf') return `${base(doc.name)}.${suffix}.txt`
  return `${base(doc.name)}.${suffix}.${ext(doc.name) || 'txt'}`
}

/** Genera el documento anonimizado en el mismo formato (los PDF salen como texto). */
export async function exportAnonymized(doc: LoadedDoc, entities: Entity[], sessionId: string): Promise<Output> {
  const m = anonymizer(entities)
  const text = m.replace(doc.text)
  const filename = outputName(doc, 'anonimizado')
  if (doc.kind === 'docx' && doc.buffer)
    return { blob: await transformDocx(doc.buffer, m.find, { sessionId, cleanMetadata: true }), filename, text }
  if (doc.kind === 'xlsx' && doc.buffer)
    return { blob: await transformXlsx(doc.buffer, m.find, { sessionId, cleanMetadata: true }), filename, text }
  return { blob: new Blob([text], { type: `${TEXT_MIME[doc.kind] ?? 'text/plain'};charset=utf-8` }), filename, text }
}

/** Restaura los datos reales en un documento (o texto) que contiene etiquetas. */
export async function exportRestored(doc: LoadedDoc, entities: Entity[]): Promise<Output> {
  const m = restorer(entities)
  const text = m.replace(doc.text)
  const filename = outputName(doc, 'restaurado')
  if (doc.kind === 'docx' && doc.buffer) return { blob: await transformDocx(doc.buffer, m.find, { sessionId: null }), filename, text }
  if (doc.kind === 'xlsx' && doc.buffer) return { blob: await transformXlsx(doc.buffer, m.find, { sessionId: null }), filename, text }
  return { blob: new Blob([text], { type: `${TEXT_MIME[doc.kind] ?? 'text/plain'};charset=utf-8` }), filename, text }
}

export { DOCX_MIME, XLSX_MIME }
