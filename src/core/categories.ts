import type { Category } from './types'

export type CategoryGroup = 'identidad' | 'documentos' | 'contacto' | 'finanzas' | 'salud' | 'otros'

export interface CategoryInfo {
  label: string
  /** Prefijo de la etiqueta: [PERSONA_1], [DNI_PERSONA_1]… */
  token: string
  group: CategoryGroup
  /** Si se puede ligar a la persona u organización que aparece justo antes (DNI_PERSONA_1) */
  linkable: boolean
  example: string
}

export const CATEGORIES: Record<Category, CategoryInfo> = {
  PERSONA: { label: 'Persona', token: 'PERSONA', group: 'identidad', linkable: false, example: 'Jaime García López' },
  ORGANIZACION: { label: 'Organización', token: 'ORGANIZACION', group: 'identidad', linkable: false, example: 'Construcciones Pérez, S.L.' },
  LUGAR: { label: 'Lugar', token: 'LUGAR', group: 'identidad', linkable: false, example: 'Crevillent' },
  DIRECCION: { label: 'Dirección', token: 'DIRECCION', group: 'contacto', linkable: true, example: 'C/ Mayor, 15, 3º B' },
  CODIGO_POSTAL: { label: 'Código postal', token: 'CP', group: 'contacto', linkable: false, example: '03001' },
  DNI: { label: 'DNI / NIF', token: 'DNI', group: 'documentos', linkable: true, example: '12345678Z' },
  NIE: { label: 'NIE', token: 'NIE', group: 'documentos', linkable: true, example: 'X1234567L' },
  CIF: { label: 'CIF', token: 'CIF', group: 'documentos', linkable: true, example: 'B12345674' },
  PASAPORTE: { label: 'Pasaporte', token: 'PASAPORTE', group: 'documentos', linkable: true, example: 'PAA123456' },
  NSS: { label: 'Nº de la Seguridad Social', token: 'NSS', group: 'documentos', linkable: true, example: '28 12345678 40' },
  TARJETA_SANITARIA: { label: 'Tarjeta sanitaria (CIP)', token: 'TSI', group: 'salud', linkable: true, example: 'MRSO910514012345' },
  HISTORIA_CLINICA: { label: 'Nº de historia clínica', token: 'NHC', group: 'salud', linkable: true, example: 'NHC 004512' },
  IBAN: { label: 'IBAN / cuenta', token: 'IBAN', group: 'finanzas', linkable: true, example: 'ES91 2100 0418 4502 0005 1332' },
  TARJETA: { label: 'Tarjeta bancaria', token: 'TARJETA', group: 'finanzas', linkable: true, example: '4111 1111 1111 1111' },
  EMAIL: { label: 'Email', token: 'EMAIL', group: 'contacto', linkable: true, example: 'nombre@dominio.es' },
  TELEFONO: { label: 'Teléfono', token: 'TELEFONO', group: 'contacto', linkable: true, example: '612 345 678' },
  URL: { label: 'Web / URL', token: 'URL', group: 'contacto', linkable: false, example: 'https://…' },
  IP: { label: 'Dirección IP', token: 'IP', group: 'contacto', linkable: false, example: '192.168.1.10' },
  FECHA_NACIMIENTO: { label: 'Fecha de nacimiento', token: 'FECHA_NACIMIENTO', group: 'salud', linkable: true, example: '14/05/1991' },
  FECHA: { label: 'Otras fechas', token: 'FECHA', group: 'otros', linkable: false, example: '30/09/2023' },
  MATRICULA: { label: 'Matrícula', token: 'MATRICULA', group: 'documentos', linkable: true, example: '1234 BCD' },
  EXPEDIENTE: { label: 'Expediente / procedimiento', token: 'EXPEDIENTE', group: 'documentos', linkable: false, example: 'P.O. 1234/2024' },
  COLEGIADO: { label: 'Nº de colegiado', token: 'COLEGIADO', group: 'documentos', linkable: true, example: 'Colegiada nº 4.512' },
  REFERENCIA: { label: 'Referencia (factura, pagaré…)', token: 'REF', group: 'finanzas', linkable: false, example: 'Pagaré PG-7781234' },
  OTRO: { label: 'Otro dato', token: 'DATO', group: 'otros', linkable: false, example: '' },
}

export const ALL_CATEGORIES = Object.keys(CATEGORIES) as Category[]

/** Clases de color por categoría (resaltado en el documento y etiquetas de la tabla). */
export const CATEGORY_COLORS: Record<CategoryGroup | 'persona' | 'organizacion', string> = {
  persona: 'bg-sky-100 text-sky-950 ring-sky-300',
  organizacion: 'bg-violet-100 text-violet-950 ring-violet-300',
  identidad: 'bg-amber-100 text-amber-950 ring-amber-300',
  documentos: 'bg-rose-100 text-rose-950 ring-rose-300',
  contacto: 'bg-emerald-100 text-emerald-950 ring-emerald-300',
  finanzas: 'bg-lime-100 text-lime-950 ring-lime-300',
  salud: 'bg-orange-100 text-orange-950 ring-orange-300',
  otros: 'bg-slate-200 text-slate-900 ring-slate-300',
}

export function categoryColor(c: Category): string {
  if (c === 'PERSONA') return CATEGORY_COLORS.persona
  if (c === 'ORGANIZACION') return CATEGORY_COLORS.organizacion
  return CATEGORY_COLORS[CATEGORIES[c].group]
}
