import type { Category, ProfileId } from './types'

export interface Profile {
  id: ProfileId
  label: string
  description: string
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
    description: 'Personas, empresas, documentos de identidad, contacto y datos bancarios.',
    categories: [...BASE, 'LUGAR', 'EXPEDIENTE', 'COLEGIADO'],
    aiDefault: false,
  },
  legal: {
    id: 'legal',
    label: 'Legal',
    description: 'Escritos, contratos y expedientes: partes, procedimientos, matrículas, colegiados.',
    categories: [...BASE, 'EXPEDIENTE', 'COLEGIADO', 'REFERENCIA'],
    aiDefault: false,
  },
  salud: {
    id: 'salud',
    label: 'Salud',
    description: 'Notas clínicas y de psicología: pacientes, familiares, historia clínica, tarjeta sanitaria y lugares.',
    categories: [...BASE, 'LUGAR', 'TARJETA_SANITARIA', 'HISTORIA_CLINICA', 'COLEGIADO'],
    aiDefault: true,
  },
  finanzas: {
    id: 'finanzas',
    label: 'Finanzas',
    description: 'Facturas, pagarés y operaciones: clientes, deudores, CIF, cuentas y referencias.',
    categories: [...BASE, 'REFERENCIA', 'LUGAR'],
    aiDefault: false,
  },
}

export const PROFILE_LIST = Object.values(PROFILES)
