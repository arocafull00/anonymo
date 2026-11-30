export type Category =
  | 'PERSONA'
  | 'ORGANIZACION'
  | 'LUGAR'
  | 'DIRECCION'
  | 'CODIGO_POSTAL'
  | 'DNI'
  | 'NIE'
  | 'CIF'
  | 'PASAPORTE'
  | 'NSS'
  | 'TARJETA_SANITARIA'
  | 'HISTORIA_CLINICA'
  | 'IBAN'
  | 'TARJETA'
  | 'EMAIL'
  | 'TELEFONO'
  | 'URL'
  | 'IP'
  | 'FECHA_NACIMIENTO'
  | 'FECHA'
  | 'MATRICULA'
  | 'EXPEDIENTE'
  | 'COLEGIADO'
  | 'REFERENCIA'
  | 'OTRO'

/** De dónde sale una detección. Se usa para decidir qué gana cuando dos detecciones se solapan. */
export type Source = 'manual' | 'lista' | 'columna' | 'patron' | 'regla' | 'ia'

/** Una aparición concreta de un dato en el texto. */
export interface Mention {
  start: number
  end: number
  text: string
  category: Category
  source: Source
  score?: number
  /** Forma corregida de un dato mal leído por el OCR (p. ej. «123456787» → «12345678Z»): se usa al restaurar */
  fixed?: string
}

/** Un dato sensible con todas sus variantes y la etiqueta que lo sustituye. */
export interface Entity {
  id: string
  category: Category
  /** Forma principal (la más completa) */
  canonical: string
  /** Todas las formas en que aparece en el documento */
  variants: string[]
  /** Etiqueta sin corchetes, p. ej. PERSONA_1 o DNI_PERSONA_1 */
  token: string
  /** Texto que se pone al restaurar */
  restoreAs: string
  enabled: boolean
  source: Source
  ownerId?: string
  count: number
  firstIndex: number
}

export type ProfileId = 'general' | 'legal' | 'salud' | 'finanzas'

export interface Session {
  id: string
  name: string
  fileName?: string
  createdAt: number
  updatedAt: number
  profileId: ProfileId
  entities: Entity[]
}

export interface ListTerm {
  term: string
  category: Category
}
