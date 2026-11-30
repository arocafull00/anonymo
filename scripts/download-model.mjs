#!/usr/bin/env node
/**
 * Descarga el modelo de IA local a public/models/ para servirlo desde tu propio servidor
 * (así la app no necesita conectarse a Hugging Face). Después compila con VITE_MODEL_HOST=/models/
 *
 *   npm run download-model
 *   VITE_MODEL_HOST=/models/ npm run build
 */
import fs from 'node:fs'
import path from 'node:path'

const MODEL = process.env.VITE_MODEL_ID || 'Xenova/bert-base-multilingual-cased-ner-hrl'
const HOST = 'https://huggingface.co'
const FILES = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'special_tokens_map.json', 'onnx/model_quantized.onnx']
const outDir = path.resolve('public/models', MODEL)

for (const file of FILES) {
  const dest = path.join(outDir, file)
  if (fs.existsSync(dest) && fs.statSync(dest).size > 0) {
    console.log(`✓ ${file} (ya descargado)`)
    continue
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  const url = `${HOST}/${MODEL}/resolve/main/${file}`
  process.stdout.write(`↓ ${file}… `)
  const res = await fetch(url)
  if (!res.ok) {
    if (file === 'special_tokens_map.json') {
      console.log('no existe, se omite')
      continue
    }
    throw new Error(`No se pudo descargar ${url}: ${res.status}`)
  }
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()))
  console.log(`${(fs.statSync(dest).size / 1e6).toFixed(1)} MB`)
}
console.log(`\nModelo listo en ${path.relative(process.cwd(), outDir)}`)
console.log('Compila con VITE_MODEL_HOST=/models/ para usarlo en lugar de Hugging Face.')
