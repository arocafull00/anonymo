/**
 * Reglas para datos sin formato fijo: nombres de persona, organizaciones, instituciones y direcciones.
 * Se apoyan en el contexto (tratamientos, «mayor de edad», «Paciente:», S.L.…).
 */
import type { Category, Mention } from './types'
import { B, ci, ciAny, escapeRe, isUpperWord, norm, trimSpan } from './text'
import { FIRST_NAMES_DISPLAY, isStopword, NAME_CONNECTORS, TITLES_RE } from './names'

const UP = '\\p{Lu}'
const LO = '\\p{Ll}'
/** Palabra de nombre: Título («García») o MAYÚSCULAS («GARCÍA»), admite guion y apóstrofo. */
const WORD = `[${UP}](?:[${LO}]+(?:[-'’][${UP}]?[${LO}]+)*|[${UP}]+(?:[-'’][${UP}]+)*)`
const CONN = `(?:de\\s+la|de\\s+las|de\\s+los|del|de|y|i|DE\\s+LA|DE\\s+LOS|DE\\s+LAS|DEL|DE|Y)`
const NAME = `${WORD}(?:\\s+(?:${CONN}\\s+)?${WORD}){0,5}`
const NAME2 = `${WORD}(?:\\s+(?:${CONN}\\s+)?${WORD}){1,5}`

const TITLE = `(?:D\\.ª|Dª|Dña\\.?|DÑA\\.?|D\\.|Don|DON|Doña|DOÑA|Sr\\.|SR\\.|Sra\\.|SRA\\.|Srta\\.|Señor|Señora|SEÑOR|SEÑORA|señor|señora|don|doña|Dr\\.|Dra\\.|DR\\.|DRA\\.|Doctor|Doctora|doctor|doctora|Excm[oa]\\.|Ilm[oa]\\.|Lcd[oa]\\.|Ld[oa]\\.)`

const LABELS = [
  'paciente', 'cliente', 'demandante', 'demandado', 'demandada', 'actor', 'actora', 'arrendador', 'arrendadora', 'arrendatario', 'arrendataria',
  'comprador', 'compradora', 'vendedor', 'vendedora', 'otorgante', 'testador', 'testadora', 'causante', 'heredero', 'heredera', 'herederos',
  'trabajador', 'trabajadora', 'empleado', 'empleada', 'interesado', 'interesada', 'solicitante', 'recurrente', 'recurrido', 'recurrida',
  'nombre', 'nombre y apellidos', 'nombre completo', 'apellidos y nombre', 'apellidos', 'titular', 'avalista', 'contacto', 'persona de contacto', 'firmante',
  'representante', 'administrador', 'administradora', 'derivado por', 'derivada por', 'psicólogo', 'psicóloga', 'psicologo', 'psicologa', 'terapeuta',
  'médico', 'médica', 'medico', 'medica', 'tutor', 'tutora', 'alumno', 'alumna', 'beneficiario', 'beneficiaria', 'asegurado', 'asegurada',
  'tomador', 'tomadora', 'deudor', 'deudora', 'cedente', 'acreedor', 'acreedora', 'padre', 'madre', 'cónyuge', 'conyuge', 'pareja', 'responsable',
  'atendido por', 'atendida por', 'remitente', 'destinatario', 'destinataria', 'de', 'para', 'a la atención de', 'att', 'fdo', 'fdo.', 'firmado',
]

const AFTER_NAME = [
  'mayor de edad', 'menor de edad', 'con d\\.?\\s?n\\.?\\s?i', 'con n\\.?\\s?i\\.?\\s?[fe]', 'con dni', 'con nif', 'con nie', 'con pasaporte',
  'con domicilio', 'provist[oa]', 'nacid[oa]', 'vecin[oa]', 'natural de', 'de profesi[oó]n', 'de nacionalidad', 'casad[oa]', 'solter[oa]',
  'viud[oa]', 'divorciad[oa]', 'en (?:su )?(?:propio )?nombre', 'actuando', 'de \\d{1,3} años', 'con fecha de nacimiento',
]

const LEGAL_FORMS =
  'S\\.\\s?L\\.(?:\\s?U\\.|\\s?L\\.|\\s?P\\.)?|S\\.\\s?A\\.(?:\\s?U\\.)?|S\\.\\s?Coop\\.(?:\\s?V\\.|\\s?And\\.)?|S\\.\\s?C\\.(?:\\s?P\\.)?|C\\.\\s?B\\.|SLU|SAU|SLL|SLP|SL|SA|S\\.L|S\\.A|Sociedad\\s+Limitada(?:\\s+Unipersonal)?|Sociedad\\s+An[oó]nima(?:\\s+Unipersonal)?|Sociedad\\s+Cooperativa'
const ORG_WORD = `[${UP}\\d][\\p{L}\\d&'’.-]*`
const ORG_CONN = `(?:de|del|la|las|los|y|e|i|&|DE|DEL|LA|LOS|LAS|Y)`

const INSTITUTIONS = [
  'Ayuntamiento', 'Hospital', 'Clínica', 'Clinica', 'Centro de Salud', 'Centro Médico', 'Centro Medico', 'Consultorio', 'Colegio', 'Instituto',
  'IES', 'CEIP', 'Universidad', 'Fundación', 'Asociación', 'Banco', 'Caja Rural', 'Cooperativa', 'Comunidad de Propietarios', 'Club', 'Parroquia',
  'Residencia', 'Notaría', 'Despacho', 'Bufete', 'Gabinete', 'Academia', 'Escuela', 'Guardería', 'Mutua', 'Gestoría', 'Asesoría', 'Farmacia',
  'Hotel', 'Restaurante', 'Taller', 'Talleres',
]

const STREET_TYPES = [
  'Calle', 'C/', 'C/.', 'Cl.', 'Avenida', 'Avda.', 'Avda', 'Av.', 'Plaza', 'Pza.', 'Plza.', 'Paseo', 'Pº', 'Camino', 'Carretera', 'Ctra.', 'Ronda',
  'Travesía', 'Glorieta', 'Urbanización', 'Urb.', 'Pasaje', 'Rambla', 'Callejón', 'Partida', 'Polígono', 'Pol.', 'Bulevar', 'Vía', 'Costanilla', 'Cuesta',
]

/** Expresión de dirección: tipo de vía + nombre + número + piso/puerta + CP + población. */
const STREET = `(?:${STREET_TYPES.map((s) => (s.endsWith('/') || s.endsWith('.') || s === 'Pº' ? escapeRe(s) : ci(s))).join('|')})`
const ADDRESS_RE = new RegExp(
  `${B}${STREET}\\s*(?:(?:de(?:\\s+la|\\s+las|\\s+los|l)?|la|las|los|el)\\s+)*[\\p{Lu}\\d][\\p{L}\\d'ºª.-]*(?:\\s+(?:(?:de(?:\\s+la|\\s+las|\\s+los|l)?|la|las|los|el|y)\\s+)*[\\p{Lu}\\d][\\p{L}\\d'ºª.-]*){0,5}` +
    `(?:,?\\s*(?:n[ºo°]\\.?\\s*|${ci('número')}\\s+|nº)?\\d+(?:\\s?[A-Za-z](?![\\p{L}]))?(?:\\s*-\\s*\\d+)?)?` +
    `(?:,?\\s*(?:\\d+[ºª]\\s?(?:[A-Za-z](?![\\p{L}]))?|${ci('bajo')}|${ci('entresuelo')}|${ci('ático')}|${ci('piso')}\\s+\\w+|${ci('puerta')}\\s+\\w+|${ci('esc')}(?:${ci('alera')}|\\.)?\\s*\\w+|${ci('planta')}\\s+\\w+|${ci('portal')}\\s+\\w+|${ci('bloque')}\\s+\\w+|${ci('pta')}\\.\\s*\\w+))*` +
    `(?:,?\\s*\\d{5}(?:\\s+[\\p{Lu}][\\p{L}-]+(?:\\s+(?:de\\s+|del\\s+)?[\\p{Lu}][\\p{L}-]+){0,2})?)?`,
  'gu',
)

const TITLE_NAME_RE = new RegExp(`(?<![\\p{L}])${TITLE}\\s+(${NAME})`, 'gu')
const LABEL_NAME_RE = new RegExp(`(?<![\\p{L}])${ciAny(LABELS)}\\s*:\\s*(?:${TITLE}\\s+)?(${NAME})`, 'gu')
const CONTEXT_NAME_RE = new RegExp(`(${NAME2})(?=\\s*,\\s*(?:${AFTER_NAME.join('|')}))`, 'gu')
const FIRSTS = FIRST_NAMES_DISPLAY.flatMap((n) => [n, n.toUpperCase()])
const FIRST_RE_SRC = `(?:${[...new Set(FIRSTS)].sort((a, b) => b.length - a.length).map(escapeRe).join('|')})`
const FIRSTNAME_RE = new RegExp(`(?<![\\p{L}])${FIRST_RE_SRC}(?:\\s+${FIRST_RE_SRC})?(?:\\s+(?:${CONN}\\s+)?${WORD}){1,3}(?![\\p{L}])`, 'gu')
const ORG_RE = new RegExp(`(?<![\\p{L}\\d])((?:${ORG_WORD}\\s+(?:${ORG_CONN}\\s+)?){0,6}${ORG_WORD}),?\\s+(?:${LEGAL_FORMS})(?![\\p{L}])`, 'gu')
const INSTITUTION_RE = new RegExp(
  `${B}(?:${INSTITUTIONS.map(escapeRe).join('|')})(?:\\s+(?:(?:de|del|de\\s+la|de\\s+los|de\\s+las|y|e)\\s+)?[\\p{Lu}\\d][\\p{L}\\d'’.-]*){1,6}`,
  'gu',
)

/** Recorta palabras vacías o tratamientos al principio y al final de un nombre. */
export function cleanName(text: string, start: number, end: number): { start: number; end: number } | null {
  let s = start
  let e = end
  const t0 = text.slice(s, e).match(TITLES_RE)
  if (t0) s += t0[0].length
  const words = () => [...text.slice(s, e).matchAll(/[^\s]+/gu)].map((m) => ({ w: m[0], i: s + m.index! }))
  let ws = words()
  while (ws.length && (isStopword(ws[0].w) || NAME_CONNECTORS.has(ws[0].w.toLowerCase()))) {
    ws.shift()
    s = ws.length ? ws[0].i : e
  }
  while (ws.length && (isStopword(ws[ws.length - 1].w) || NAME_CONNECTORS.has(ws[ws.length - 1].w.toLowerCase()))) {
    ws.pop()
    e = ws.length ? ws[ws.length - 1].i + ws[ws.length - 1].w.length : s
  }
  const span = trimSpan(text, s, e)
  if (span.end - span.start < 2) return null
  const real = ws.filter((x) => !NAME_CONNECTORS.has(x.w.toLowerCase()))
  if (!real.length) return null
  // Un nombre en MAYÚSCULAS de una sola palabra suele ser ruido (DEMANDA, ACTA…)
  if (real.length === 1 && isUpperWord(real[0].w) && real[0].w.length < 4) return null
  return span
}

function collect(re: RegExp, text: string, category: Category, group = 0, clean = cleanName): Mention[] {
  const out: Mention[] = []
  re.lastIndex = 0
  for (const m of text.matchAll(re)) {
    const value = m[group]
    if (!value) continue
    const start = m.index! + (group ? m[0].indexOf(value) : 0)
    const span = clean(text, start, start + value.length)
    if (!span) continue
    out.push({ start: span.start, end: span.end, text: text.slice(span.start, span.end), category, source: 'regla' })
  }
  return out
}

const cleanOrg = (text: string, start: number, end: number) => {
  let s = start
  const ws = [...text.slice(start, end).matchAll(/[^\s]+/gu)]
  for (const w of ws) {
    if (isStopword(w[0])) s = start + w.index! + w[0].length
    else break
  }
  const span = trimSpan(text, s, end, true)
  if (span.end - span.start < 3) return null
  return span
}

const cleanPlain = (text: string, start: number, end: number) => {
  const span = trimSpan(text, start, end)
  return span.end - span.start >= 4 ? span : null
}

/** Detección por reglas: personas, organizaciones, instituciones y direcciones. */
export function detectRules(text: string): Mention[] {
  const persons = [
    ...collect(TITLE_NAME_RE, text, 'PERSONA', 1),
    ...collect(LABEL_NAME_RE, text, 'PERSONA', 1),
    ...collect(CONTEXT_NAME_RE, text, 'PERSONA', 1, (t, s, e) => {
      // «Procuradora de los Tribunales, en nombre…»: tras limpiar deben quedar al menos dos palabras de nombre
      const span = cleanName(t, s, e)
      return span && t.slice(span.start, span.end).split(/\s+/).filter((w) => /^\p{Lu}/u.test(w)).length >= 2 ? span : null
    }),
    ...collect(FIRSTNAME_RE, text, 'PERSONA'),
  ]
  const orgs = [
    ...collect(ORG_RE, text, 'ORGANIZACION', 0, (t, s, e) => cleanOrg(t, s, e)),
    ...collect(INSTITUTION_RE, text, 'ORGANIZACION', 0, cleanPlain),
  ]
  // Una «persona» que en realidad es una empresa (p. ej. «X, S.L., con NIF…») la descarta la organización
  const filteredPersons = persons.filter((p) => !orgs.some((o) => p.start < o.end && o.start < p.end))
  const addresses = collect(ADDRESS_RE, text, 'DIRECCION', 0, (t, s, e) => {
    const span = trimSpan(t, s, e)
    // Exigir al menos un número o un nombre de vía de dos palabras para evitar «Plaza» sola
    const v = t.slice(span.start, span.end)
    return /\d/.test(v) || v.split(/\s+/).length >= 3 ? span : null
  })
  return [...filteredPersons, ...orgs, ...addresses]
}

/** Etiquetas de columna de Excel/CSV que indican qué tipo de dato contiene la columna. */
export function categoryFromHeader(header: string): Category | null {
  const h = norm(header)
  if (!h) return null
  const has = (...ws: string[]) => ws.some((w) => new RegExp(`(?:^|[^a-z])${w}(?:$|[^a-z])`).test(h))
  if (has('fecha de nacimiento', 'f nac', 'f. nac', 'nacimiento')) return 'FECHA_NACIMIENTO'
  if (has('cif')) return 'CIF'
  if (has('nie')) return 'NIE'
  if (has('dni', 'nif', 'documento')) return 'DNI'
  if (has('iban', 'cuenta', 'ccc')) return 'IBAN'
  if (has('email', 'e-mail', 'correo', 'mail')) return 'EMAIL'
  if (has('telefono', 'tel', 'movil', 'tlf', 'tfno', 'fijo')) return 'TELEFONO'
  if (has('direccion', 'domicilio', 'calle')) return 'DIRECCION'
  if (has('cp', 'codigo postal', 'c.p.')) return 'CODIGO_POSTAL'
  if (has('nss', 'seguridad social', 'afiliacion', 'naf')) return 'NSS'
  if (has('nhc', 'historia clinica', 'historia')) return 'HISTORIA_CLINICA'
  if (has('cip', 'tarjeta sanitaria', 'tsi')) return 'TARJETA_SANITARIA'
  if (has('matricula')) return 'MATRICULA'
  if (has('pagare', 'factura', 'poliza', 'contrato', 'cheque', 'referencia', 'ref')) return 'REFERENCIA'
  if (has('ciudad', 'localidad', 'poblacion', 'municipio', 'provincia')) return 'LUGAR'
  if (has('cedente', 'deudor', 'deudora', 'empresa', 'razon social', 'proveedor', 'acreedor', 'librado', 'librador', 'entidad', 'compania', 'sociedad', 'cliente'))
    return 'ORGANIZACION'
  if (has('nombre', 'apellidos', 'apellido', 'contacto', 'paciente', 'titular', 'avalista', 'responsable', 'empleado', 'empleada', 'alumno', 'alumna', 'trabajador', 'persona', 'firmante', 'representante'))
    return 'PERSONA'
  return null
}

export const LEGAL_FORM_RE = new RegExp(`,?\\s*(?:${LEGAL_FORMS})\\.?$`, 'u')
