import type { Category, ProfileId } from './types'

export interface Profile {
  id: ProfileId
  label: string
  categories: Category[]
  /** Si la IA local se activa por defecto en este perfil */
  aiDefault: boolean
}

const BASE: Category[] = [
  'PERSONA', 'ORGANIZACION', 'DIRECCION', 'CODIGO_POSTAL', 'DNI', 'NIE', 'CIF', 'PASAPORTE', 'NSS', 'IBAN', 'TARJETA',
  'EMAIL', 'TELEFONO', 'URL', 'IP', 'FECHA_NACIMIENTO', 'MATRICULA',
]

export const PROFILES: Record<ProfileId, Profile> = {
  general: {
    id: 'general',
    label: 'General',
    categories: [...BASE, 'LUGAR', 'EXPEDIENTE', 'COLEGIADO'],
    aiDefault: false,
  },
  legal: {
    id: 'legal',
    label: 'Legal',
    categories: [...BASE, 'EXPEDIENTE', 'COLEGIADO', 'REFERENCIA'],
    aiDefault: false,
  },
  salud: {
    id: 'salud',
    label: 'Salud',
    categories: [...BASE, 'LUGAR', 'TARJETA_SANITARIA', 'HISTORIA_CLINICA', 'COLEGIADO'],
    aiDefault: true,
  },
  finanzas: {
    id: 'finanzas',
    label: 'Finanzas',
    categories: [...BASE, 'REFERENCIA', 'LUGAR'],
    aiDefault: false,
  },
}

export const PROFILE_LIST = Object.values(PROFILES)
