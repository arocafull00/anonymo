/**
 * Configuración de la instalación. Todo se puede cambiar con variables de entorno al compilar (ver README).
 */
const env = import.meta.env

export const CONFIG = {
  /** Modelo de reconocimiento de nombres, organizaciones y lugares (transformers.js) */
  modelId: (env.VITE_MODEL_ID as string) || 'Xenova/bert-base-multilingual-cased-ner-hrl',
  /**
   * De dónde se descarga el modelo. Por defecto, Hugging Face.
   * Para no depender de terceros: `npm run download-model` y VITE_MODEL_HOST=/models/
   */
  modelHost: (env.VITE_MODEL_HOST as string) || 'https://huggingface.co/',
  modelSizeMb: 178,
  /** Autoría y enlace que se muestran en el pie (déjalo vacío para ocultarlo) */
  author: {
    name: (env.VITE_AUTHOR_NAME as string) || '',
    url: (env.VITE_AUTHOR_URL as string) || '',
    cta: (env.VITE_AUTHOR_CTA as string) || '',
  },
  repoUrl: (env.VITE_REPO_URL as string) || '',
}

export const isLocalModelHost = (host = CONFIG.modelHost) => !/^https?:\/\//.test(host)
