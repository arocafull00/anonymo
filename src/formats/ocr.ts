import { createWorker, OEM, type Worker } from 'tesseract.js'

/**
 * OCR en el navegador con tesseract.js. El motor (wasm) y el idioma español se sirven desde la propia app
 * (carpeta /ocr/, ver el plugin `ocrAssets` de vite.config.ts): no se conecta a ningún CDN y la imagen no sale del navegador.
 */
const OCR_BASE = new URL(`${import.meta.env.BASE_URL}ocr/`, location.href).href

export type OcrProgress = (p: number) => void

export async function createOcr(onProgress?: OcrProgress): Promise<Worker> {
  return createWorker('spa', OEM.LSTM_ONLY, {
    workerPath: `${OCR_BASE}worker.min.js`,
    corePath: OCR_BASE,
    langPath: OCR_BASE,
    workerBlobURL: false,
    logger: (m) => {
      if (m.status === 'recognizing text') onProgress?.(m.progress)
    },
  })
}
