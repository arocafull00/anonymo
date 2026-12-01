import { useState } from 'react'
import type { Category } from '@/core/types'
import { categoryColor } from '@/core/categories'
import { cn } from '@/lib/utils'

type Piece = string | { real: string; token: string; c: Category }

interface UseCase {
  label: string
  doc: Piece[]
  text: string
}

const CASES: UseCase[] = [
  {
    label: 'Abogados',
    doc: [
      'Don ',
      { real: 'Javier Molina Sáez', token: '[PERSONA_1]', c: 'PERSONA' },
      ', con DNI ',
      { real: '23456789D', token: '[DNI_PERSONA_1]', c: 'DNI' },
      ' y domicilio en ',
      { real: 'C/ Reina Victoria, 12, 4º A', token: '[DIRECCION_PERSONA_1]', c: 'DIRECCION' },
      ', interpone demanda contra ',
      { real: 'Inmobiliaria Levante, S.L.', token: '[ORGANIZACION_1]', c: 'ORGANIZACION' },
      ' en el procedimiento ',
      { real: 'P.O. 482/2026', token: '[EXPEDIENTE_1]', c: 'EXPEDIENTE' },
      '.',
    ],
    text: 'Resume demandas y redacta escritos con IA sin desvelar quiénes son tus clientes.',
  },
  {
    label: 'Psicólogos y salud',
    doc: [
      'La paciente ',
      { real: 'Lucía Fernández Ortiz', token: '[PERSONA_1]', c: 'PERSONA' },
      ', nacida el ',
      { real: '14/05/1991', token: '[FECHA_NACIMIENTO_PERSONA_1]', c: 'FECHA_NACIMIENTO' },
      ', historia clínica ',
      { real: 'NHC 004512', token: '[NHC_PERSONA_1]', c: 'HISTORIA_CLINICA' },
      ', refiere ansiedad desde su traslado a ',
      { real: 'Crevillent', token: '[LUGAR_1]', c: 'LUGAR' },
      '.',
    ],
    text: 'Prepara informes y notas de sesión con IA sin exponer a tus pacientes.',
  },
  {
    label: 'Gestorías y finanzas',
    doc: [
      'Transferencia de ',
      { real: 'Construcciones Pérez, S.L.', token: '[ORGANIZACION_1]', c: 'ORGANIZACION' },
      ' (CIF ',
      { real: 'B12345674', token: '[CIF_ORGANIZACION_1]', c: 'CIF' },
      ') a la cuenta ',
      { real: 'ES91 2100 0418 4502 0005 1332', token: '[IBAN_1]', c: 'IBAN' },
      ' por el ',
      { real: 'Pagaré PG-7781234', token: '[REF_1]', c: 'REFERENCIA' },
      '.',
    ],
    text: 'Analiza extractos y operaciones con IA sin compartir cuentas ni CIF.',
  },
  {
    label: 'Recursos humanos',
    doc: [
      'Evaluación de ',
      { real: 'Andrés Navarro Gil', token: '[PERSONA_1]', c: 'PERSONA' },
      ', NSS ',
      { real: '28 12345678 40', token: '[NSS_PERSONA_1]', c: 'NSS' },
      ', email ',
      { real: 'andres.navarro@empresa.es', token: '[EMAIL_PERSONA_1]', c: 'EMAIL' },
      ', teléfono ',
      { real: '612 345 678', token: '[TELEFONO_PERSONA_1]', c: 'TELEFONO' },
      '.',
    ],
    text: 'Revisa currículums y evaluaciones con IA sin ceder datos de tu plantilla.',
  },
]

function Doc({ pieces, anonymized }: { pieces: Piece[]; anonymized: boolean }) {
  return (
    <p className="anon-doc">
      {pieces.map((p, i) =>
        typeof p === 'string' ? (
          <span key={i}>{p}</span>
        ) : (
          <mark key={i} className={cn('anon-mark ring-1 ring-inset', categoryColor(p.c), anonymized && 'font-mono text-[0.82em] font-medium')}>
            {anonymized ? p.token : p.real}
          </mark>
        ),
      )}
    </p>
  )
}

export function UseCases() {
  const [active, setActive] = useState(0)
  const current = CASES[active]

  return (
    <section aria-labelledby="casos" className="space-y-8">
      <h2 id="casos" className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">
        Casos de uso
      </h2>

      <div role="tablist" className="flex flex-wrap justify-center gap-2">
        {CASES.map((c, i) => (
          <button
            key={c.label}
            type="button"
            role="tab"
            aria-selected={i === active}
            onClick={() => setActive(i)}
            className={cn(
              'h-10 rounded-full px-5 text-sm font-semibold transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.97]',
              i === active ? 'bg-brand-accent text-foreground' : 'bg-foreground text-background hover:bg-foreground/85',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div key={active} role="tabpanel" className="animate-in fade-in space-y-4 duration-200 ease-out">
        <div className="grid gap-4 sm:grid-cols-2">
          {[false, true].map((anonymized) => (
            <figure key={String(anonymized)} className="space-y-3">
              <p className="px-1 text-lg font-semibold tracking-tight">{anonymized ? 'Después' : 'Antes'}</p>
              <div className="flex min-h-48 items-center rounded-xl border bg-card p-5 text-card-foreground sm:p-6">
                <Doc pieces={current.doc} anonymized={anonymized} />
              </div>
              <figcaption className="px-1 text-sm text-muted-foreground">{anonymized ? 'Resultado anonimizado' : 'Tu documento'}</figcaption>
            </figure>
          ))}
        </div>
        <p className="rounded-3xl bg-brand-accent px-6 py-6 text-center text-lg font-semibold tracking-tight text-balance sm:px-12">{current.text}</p>
      </div>
    </section>
  )
}
