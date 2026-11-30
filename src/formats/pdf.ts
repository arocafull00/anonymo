import type { Worker } from 'tesseract.js'

export interface PdfReadProgress {
  /** Página que se está leyendo con OCR (1-based) y total de páginas que necesitan OCR */
  page: number
  pages: number
  /** Progreso global del OCR, de 0 a 1 */
  value: number
}

export interface PdfText {
  text: string
  /** Número de páginas que se han leído con OCR (escaneadas, sin capa de texto) */
  ocrPages: number
}

/** Una página con menos caracteres que esto se considera escaneada y se lee con OCR. */
const MIN_CHARS = 20
/** Escala de renderizado para el OCR (72 ppp × 3 ≈ 216 ppp, buen equilibrio entre precisión y velocidad). */
const OCR_SCALE = 3

/**
 * Extrae el texto de un PDF con pdf.js (en el navegador, sin enviar nada). Las páginas escaneadas,
 * que solo tienen imágenes, se convierten en imagen y se leen con OCR.
 */
export async function readPdf(buffer: ArrayBuffer, onProgress?: (p: PdfReadProgress) => void): Promise<PdfText> {
  const pdfjs = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer) })
  const pdf = await task.promise
  const pages: string[] = []
  const scanned: number[] = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent()
    let page = ''
    for (const item of content.items) {
      if (!('str' in item)) continue
      page += item.str + (item.hasEOL ? '\n' : '')
    }
    page = page.trim()
    pages.push(page)
    if (page.replace(/\s/g, '').length < MIN_CHARS) scanned.push(i)
  }

  if (scanned.length) {
    let ocr: Worker | undefined
    let current = 0
    const report = (p: number) => onProgress?.({ page: current + 1, pages: scanned.length, value: (current + p) / scanned.length })
    try {
      report(0)
      const { createOcr } = await import('./ocr')
      ocr = await createOcr(report)
      for (; current < scanned.length; current++) {
        report(0)
        const n = scanned[current]
        const canvas = await renderPage(await pdf.getPage(n))
        const { data } = await ocr.recognize(canvas)
        canvas.width = canvas.height = 0
        const text = cleanOcr(data.text)
        // Si la página tenía algo de texto (un pie, un sello) y el OCR no saca más, se conserva lo que había
        if (text.length > pages[n - 1].length) pages[n - 1] = text
      }
    } catch (e) {
      await task.destroy()
      throw new Error(`No se ha podido leer el PDF escaneado con OCR: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      await ocr?.terminate()
    }
  }

  await task.destroy()
  return { text: pages.join('\n\n'), ocrPages: scanned.length }
}

type PdfPage = Awaited<ReturnType<Awaited<ReturnType<typeof import('pdfjs-dist').getDocument>['promise']>['getPage']>>

async function renderPage(page: PdfPage): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale: OCR_SCALE })
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(viewport.width)
  canvas.height = Math.ceil(viewport.height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('el navegador no permite dibujar la página')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvas, canvasContext: ctx, viewport }).promise
  return canvas
}

/** Limpia el texto del OCR: une las palabras cortadas con guion al final de línea y quita espacios sobrantes. */
function cleanOcr(text: string): string {
  return text
    .replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
