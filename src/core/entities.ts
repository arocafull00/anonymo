/**
 * Convierte las menciones detectadas en una tabla de correspondencias:
 * resuelve solapamientos, agrupa variantes de una misma persona o dato y asigna etiquetas.
 */
import type { Category, Entity, ListTerm, Mention, Source } from './types'
import { CATEGORIES } from './categories'
import { alnum, escapeRe, isUpperWord, norm, uid } from './text'
import { FIRST_NAMES, NAME_CONNECTORS, TITLES_RE } from './names'
import { cleanName, LEGAL_FORM_RE } from './rules'
import { anonymizer } from './matcher'

const SOURCE_RANK: Record<Source, number> = { manual: 6, lista: 5, columna: 4, patron: 4, regla: 3, ia: 3 }
const FREE_TEXT: Category[] = ['PERSONA', 'ORGANIZACION', 'LUGAR', 'DIRECCION', 'OTRO']
/** Categorías que se pueden ligar al propietario más cercano: PERSONA u ORGANIZACION */
const OWNERS: Category[] = ['PERSONA', 'ORGANIZACION']
/** Datos que casi siempre son de una persona (si hay una persona cerca, se prefiere a la empresa) */
const PERSON_FIRST: Category[] = ['DNI', 'NIE', 'PASAPORTE', 'NSS', 'TARJETA_SANITARIA', 'HISTORIA_CLINICA', 'FECHA_NACIMIENTO', 'COLEGIADO', 'TELEFONO', 'EMAIL']

export interface BuildOptions {
  categories: Set<Category>
  never?: string[]
  always?: ListTerm[]
}

/** Clave para agrupar: dos menciones con la misma clave son el mismo dato. */
export function entityKey(category: Category, text: string): string {
  if (category === 'PERSONA') return `PERSONA:${norm(text.replace(TITLES_RE, ''))}`
  if (category === 'ORGANIZACION') return `ORGANIZACION:${norm(text.replace(LEGAL_FORM_RE, '')).replace(/[^a-z0-9ñ ]/g, '').trim()}`
  if (FREE_TEXT.includes(category)) return `${category}:${norm(text).replace(/[.,]/g, '')}`
  return `${category}:${alnum(text)}`
}

const nameWords = (s: string) =>
  norm(s.replace(TITLES_RE, ''))
    .split(' ')
    .filter((w) => w && !NAME_CONNECTORS.has(w))

/** Menciones de las listas «siempre anonimizar»: se buscan literalmente en el texto. */
export function listMentions(text: string, always: ListTerm[]): Mention[] {
  const out: Mention[] = []
  for (const { term, category } of always) {
    const t = term.trim()
    if (t.length < 2) continue
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(t).replace(/\s+/g, '\\s+')}(?![\\p{L}\\p{N}])`, 'giu')
    for (const m of text.matchAll(re)) out.push({ start: m.index!, end: m.index! + m[0].length, text: m[0], category, source: 'lista' })
  }
  return out
}

/** Limpia menciones de IA: ajusta a palabras completas, quita tratamientos y descarta ruido. */
export function cleanAiMentions(text: string, mentions: Mention[]): Mention[] {
  const out: Mention[] = []
  for (const m of mentions) {
    let { start, end } = m
    while (start > 0 && /[\p{L}\p{N}]/u.test(text[start - 1])) start--
    while (end < text.length && /[\p{L}\p{N}]/u.test(text[end])) end++
    const span = m.category === 'PERSONA' ? cleanName(text, start, end) : { start, end }
    if (!span) continue
    const value = text.slice(span.start, span.end)
    if (value.length < 2 || !/^\p{Lu}/u.test(value)) continue
    if (m.category !== 'PERSONA' && value.length < 3) continue
    if ((m.score ?? 1) < (m.category === 'PERSONA' ? 0.5 : 0.7)) continue
    out.push({ ...m, start: span.start, end: span.end, text: value })
  }
  return out
}

/** Elige, entre menciones que se solapan, la más fiable (y la más larga a igualdad). */
export function resolveOverlaps(mentions: Mention[]): Mention[] {
  const sorted = [...mentions].sort(
    (a, b) => SOURCE_RANK[b.source] - SOURCE_RANK[a.source] || b.end - b.start - (a.end - a.start) || a.start - b.start,
  )
  const taken: Mention[] = []
  for (const m of sorted) {
    if (taken.some((t) => m.start < t.end && t.start < m.end)) continue
    taken.push(m)
  }
  return taken.sort((a, b) => a.start - b.start)
}

interface Group {
  key: string
  category: Category
  mentions: Mention[]
  source: Source
}

function pickCanonical(g: Group): string {
  const forms = [...new Set(g.mentions.map((m) => m.text.replace(/\s+/g, ' ').trim()))]
  return forms.sort((a, b) => {
    const upA = isUpperWord(a.replace(/[^\p{L}]/gu, '')) ? 1 : 0
    const upB = isUpperWord(b.replace(/[^\p{L}]/gu, '')) ? 1 : 0
    return b.length - a.length || upA - upB
  })[0]
}

/** Construye la tabla de entidades a partir de las menciones. */
export function buildEntities(text: string, raw: Mention[], opts: BuildOptions): Entity[] {
  const never = new Set((opts.never ?? []).map(norm).filter(Boolean))
  const mentions = resolveOverlaps(
    raw.filter((m) => {
      if (!opts.categories.has(m.category) && m.source !== 'manual' && m.source !== 'lista') return false
      return !never.has(norm(m.text)) && !never.has(norm(m.text.replace(TITLES_RE, '')))
    }),
  )

  // 1. Agrupar por clave
  const groups = new Map<string, Group>()
  for (const m of mentions) {
    // Un dato mal leído por el OCR se agrupa con el mismo dato bien leído en otra parte del documento
    const key = entityKey(m.category, m.fixed ?? m.text)
    const g = groups.get(key)
    if (g) {
      g.mentions.push(m)
      if (SOURCE_RANK[m.source] > SOURCE_RANK[g.source]) g.source = m.source
    } else groups.set(key, { key, category: m.category, mentions: [m], source: m.source })
  }

  // 2. Fusionar nombres parciales con el nombre completo («Sr. García» → «Jaime García López») si solo hay un candidato
  const persons = [...groups.values()].filter((g) => g.category === 'PERSONA')
  // De más largo a más corto: «GARCÍA LÓPEZ» se une antes a «Jaime García López», y luego «García» solo tiene un candidato
  persons.sort((a, b) => nameWords(pickCanonical(b)).length - nameWords(pickCanonical(a)).length)
  for (const small of persons) {
    if (!groups.has(small.key)) continue
    const sw = nameWords(pickCanonical(small))
    if (!sw.length) continue
    const supers = persons.filter((big) => {
      if (big === small || !groups.has(big.key)) return false
      const bw = nameWords(pickCanonical(big))
      return bw.length > sw.length && sw.every((w) => bw.includes(w))
    })
    if (supers.length === 1) {
      supers[0].mentions.push(...small.mentions)
      groups.delete(small.key)
    }
  }
  // Mismo criterio para organizaciones («Reformas Altamira» ↔ «Reformas Altamira SLU»)
  const orgs = [...groups.values()].filter((g) => g.category === 'ORGANIZACION')
  for (const small of orgs) {
    const sk = small.key.split(':')[1]
    const supers = orgs.filter((big) => big !== small && groups.has(big.key) && big.key.split(':')[1].startsWith(sk) && big.key !== small.key)
    if (supers.length === 1 && sk.length >= 4) {
      supers[0].mentions.push(...small.mentions)
      groups.delete(small.key)
    }
  }

  // 3. Crear entidades
  const list = [...groups.values()].map((g) => {
    g.mentions.sort((a, b) => a.start - b.start)
    const canonical = pickCanonical(g)
    const variants = [...new Set(g.mentions.map((m) => m.text.replace(/\s+/g, ' ').trim()))]
    const e: Entity = {
      id: uid(),
      category: g.category,
      canonical,
      variants,
      token: '',
      restoreAs: g.mentions.find((m) => m.fixed)?.fixed ?? canonical,
      enabled: true,
      source: g.source,
      count: 0,
      firstIndex: g.mentions[0].start,
    }
    return { e, g }
  })

  // 4. Variantes generadas para personas: apellidos sin el nombre de pila y nombre de pila solo (si no es ambiguo)
  const firstNameUse = new Map<string, number>()
  for (const { e } of list) {
    if (e.category !== 'PERSONA') continue
    const w = nameWords(e.canonical)
    if (w.length >= 2 && FIRST_NAMES.has(w[0])) firstNameUse.set(w[0], (firstNameUse.get(w[0]) ?? 0) + 1)
  }
  for (const { e } of list) {
    if (e.category !== 'PERSONA') continue
    const words = e.canonical.replace(TITLES_RE, '').split(/\s+/)
    let i = 0
    while (i < words.length - 1 && FIRST_NAMES.has(norm(words[i]))) i++
    if (i === 0 || i >= words.length) continue
    const surnames = words.slice(i).join(' ')
    const candidates: string[] = []
    if (words.length - i >= 2) candidates.push(surnames)
    if (firstNameUse.get(norm(words[0])) === 1) candidates.push(words.slice(0, i).join(' '))
    for (const c of candidates) {
      const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${escapeRe(c).replace(/\s+/g, '\\s+')}|${escapeRe(c.toUpperCase()).replace(/\s+/g, '\\s+')})(?![\\p{L}\\p{N}])`, 'u')
      if (re.test(text) && !e.variants.some((v) => norm(v) === norm(c))) e.variants.push(c)
    }
  }

  // 5. Etiquetas: numeración por categoría en orden de aparición, ligando datos a su propietario
  list.sort((a, b) => a.e.firstIndex - b.e.firstIndex)
  const counters = new Map<Category, number>()
  const ownerMentions = mentions.filter((m) => OWNERS.includes(m.category))
  const entityOfMention = new Map<Mention, Entity>()
  for (const { e, g } of list) for (const m of g.mentions) entityOfMention.set(m, e)
  for (const { e } of list) {
    if (!OWNERS.includes(e.category)) continue
    const n = (counters.get(e.category) ?? 0) + 1
    counters.set(e.category, n)
    e.token = `${CATEGORIES[e.category].token}_${n}`
  }
  const perOwner = new Map<string, number>()
  for (const { e, g } of list) {
    if (OWNERS.includes(e.category)) continue
    const info = CATEGORIES[e.category]
    let owner: Entity | undefined
    if (info.linkable) {
      const first = g.mentions[0]
      // Propietario: persona u organización justo antes, en el mismo párrafo o, si cruza líneas (tablas), muy cerca
      const near = ownerMentions.filter((o) => {
        if (o.end > first.start) return false
        const parts = text.slice(o.end, first.start).split('\n')
        if (parts.length === 1) return parts[0].length <= 250
        // Cruzando líneas (cabeceras de fichas, filas de tablas): solo si las líneas intermedias son cortas
        return (
          parts.length <= 5 &&
          parts[0].length <= 250 &&
          parts.slice(1, -1).every((p) => p.trim() && p.length <= 100) &&
          parts[parts.length - 1].length <= 100
        )
      })
      const wanted: Category[] = e.category === 'CIF' ? ['ORGANIZACION'] : PERSON_FIRST.includes(e.category) ? ['PERSONA', 'ORGANIZACION'] : []
      let prev: Mention | undefined
      for (const cat of wanted) {
        prev = near.filter((o) => o.category === cat).pop()
        if (prev) break
      }
      prev ??= wanted.length ? undefined : near.pop()
      const cand = prev && entityOfMention.get(prev)
      if (cand) owner = cand
    }
    if (owner) {
      const k = `${owner.id}:${e.category}`
      const n = (perOwner.get(k) ?? 0) + 1
      perOwner.set(k, n)
      e.ownerId = owner.id
      e.token = `${info.token}${n > 1 ? n : ''}_${owner.token}`
    } else {
      const n = (counters.get(e.category) ?? 0) + 1
      counters.set(e.category, n)
      e.token = `${info.token}_${n}`
    }
  }

  const entities = list.map((x) => x.e)
  return countOccurrences(text, entities)
}

/** Recalcula cuántas veces aparece cada entidad en el texto. */
export function countOccurrences(text: string, entities: Entity[]): Entity[] {
  const all = entities.map((e) => ({ ...e, enabled: true }))
  const hits = anonymizer(all).find(text)
  const counts = new Map<string, number>()
  for (const h of hits) counts.set(h.entityId, (counts.get(h.entityId) ?? 0) + 1)
  return entities.map((e) => ({ ...e, count: counts.get(e.id) ?? 0 }))
}

/** Añade un dato marcado a mano. Si ya existe una entidad equivalente, se añade como variante. */
export function addManual(text: string, entities: Entity[], value: string, category: Category): Entity[] {
  const v = value.replace(/\s+/g, ' ').trim()
  if (!v) return entities
  const key = entityKey(category, v)
  const existing = entities.find((e) => entityKey(e.category, e.canonical) === key || e.variants.some((x) => entityKey(e.category, x) === key))
  let next: Entity[]
  if (existing) {
    next = entities.map((e) => (e === existing ? { ...e, enabled: true, variants: [...new Set([...e.variants, v])] } : e))
  } else {
    const prefix = CATEGORIES[category].token
    const used = new Set(entities.map((e) => e.token))
    let n = 1
    while (used.has(`${prefix}_${n}`)) n++
    next = [
      ...entities,
      {
        id: uid(),
        category,
        canonical: v,
        variants: [v],
        token: `${prefix}_${n}`,
        restoreAs: v,
        enabled: true,
        source: 'manual',
        count: 0,
        firstIndex: Math.max(0, text.indexOf(v)),
      },
    ]
  }
  return countOccurrences(text, next)
}
