import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/**
 * Política de seguridad (CSP) incluida en la página compilada: la app solo puede conectarse a su propio
 * servidor y, si se usa, al servidor del modelo de IA. Así se garantiza que el texto no sale del navegador.
 */
function csp(modelHost: string): Plugin {
  const remote = /^https?:\/\//.test(modelHost)
  const origins = remote
    ? new URL(modelHost).hostname.endsWith('huggingface.co')
      ? 'https://huggingface.co https://*.huggingface.co https://*.hf.co'
      : new URL(modelHost).origin
    : ''
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "worker-src 'self' blob:",
    `connect-src 'self' blob: data: ${origins}`.trim(),
    "img-src 'self' data: blob:",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ')
  return {
    name: 'anonymo-csp',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  }
}

/**
 * Motor de OCR (tesseract.js) y datos del idioma español, servidos desde la propia app en /ocr/
 * para no depender de un CDN (la CSP lo bloquearía y la imagen nunca sale del navegador).
 * Las variantes del motor son solo LSTM; tesseract.js elige una según el navegador admita SIMD o no.
 */
const OCR_FILES: Record<string, string> = {
  'worker.min.js': 'tesseract.js/dist/worker.min.js',
  'tesseract-core-lstm.wasm.js': 'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js': 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js': 'tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
  'spa.traineddata.gz': '@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz',
}

function ocrAssets(): Plugin {
  const source = (name: string) => path.resolve(import.meta.dirname, 'node_modules', OCR_FILES[name])
  return {
    name: 'anonymo-ocr-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const match = req.url?.split('?')[0].match(/\/ocr\/([^/]+)$/)
        if (!match || !OCR_FILES[match[1]]) return next()
        res.setHeader('Content-Type', match[1].endsWith('.js') ? 'text/javascript' : 'application/octet-stream')
        fs.createReadStream(source(match[1])).pipe(res)
      })
    },
    generateBundle() {
      for (const name of Object.keys(OCR_FILES)) this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: fs.readFileSync(source(name)) })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    base: env.VITE_BASE || '/',
    plugins: [react(), tailwindcss(), ocrAssets(), csp(env.VITE_MODEL_HOST || 'https://huggingface.co/')],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
    worker: { format: 'es' },
    build: { chunkSizeWarningLimit: 1500 },
  }
})
