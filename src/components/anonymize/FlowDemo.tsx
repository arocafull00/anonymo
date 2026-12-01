import { useEffect, useState } from 'react'
import type { Category } from '@/core/types'
import { categoryColor } from '@/core/categories'
import { cn } from '@/lib/utils'

type Piece = string | { real: string; token: string; c: Category; mark: number; swap: number }

const DOC: Piece[] = [
  'El arrendatario ',
  { real: 'Marcos García Ruiz', token: '[PERSONA_1]', c: 'PERSONA', mark: 1, swap: 4 },
  ', con DNI ',
  { real: '45678912S', token: '[DNI_PERSONA_1]', c: 'DNI', mark: 2, swap: 5 },
  ' y teléfono ',
  { real: '634 987 321', token: '[TELEFONO_PERSONA_1]', c: 'TELEFONO', mark: 3, swap: 6 },
  ', reclama la devolución de la fianza del piso.',
]

const REPLY: Piece[] = [
  { real: 'Marcos García Ruiz', token: '[PERSONA_1]', c: 'PERSONA', mark: 7, swap: -8 },
  ' puede reclamarla por burofax. El arrendador tiene 30 días para devolverla.',
]

const FRAMES = [1100, 320, 320, 1000, 260, 260, 1300, 2000, 3600]
const REPLY_AT = 7
const PHASES = ['Original', 'Para la IA', 'Restaurado']
const phaseOf = (f: number) => (f < 4 ? 0 : f < 8 ? 1 : 2)

function Line({ pieces, frame, className }: { pieces: Piece[]; frame: number; className?: string }) {
  return (
    <p className={cn('anon-doc', className)}>
      {pieces.map((p, i) => {
        if (typeof p === 'string') return <span key={i}>{p}</span>
        const tokenShown = p.swap > 0 ? frame >= p.swap : frame < -p.swap
        const marked = frame >= p.mark
        const text = tokenShown ? p.token : p.real
        return (
          <mark
            key={`${i}-${text}`}
            className={cn(
              'anon-mark transition-colors duration-300 ease-out',
              marked ? cn('ring-1 ring-inset', categoryColor(p.c)) : 'bg-transparent text-inherit',
              tokenShown && 'font-mono text-[0.82em] font-medium',
              (tokenShown || frame > REPLY_AT) && marked && 'anon-wipe',
            )}
          >
            {text}
          </mark>
        )
      })}
    </p>
  )
}

export function FlowDemo() {
  const [frame, setFrame] = useState(0)
  const [still] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const shown = still ? FRAMES.length - 1 : frame

  useEffect(() => {
    if (still) return
    const t = setTimeout(() => setFrame((f) => (f + 1) % FRAMES.length), FRAMES[frame])
    return () => clearTimeout(t)
  }, [frame, still])

  const phase = phaseOf(shown)
  const replyIn = shown >= REPLY_AT

  return (
    <figure
      className="flex h-full flex-col justify-center gap-6 rounded-3xl bg-primary p-5 sm:p-10"
      aria-label="Ejemplo: los datos personales se cambian por etiquetas y después se restauran"
    >
      <div className="rounded-xl bg-card p-5 text-card-foreground shadow-xl shadow-black/20 sm:p-7">
        <Line pieces={DOC} frame={shown} />
        <div
          className={cn(
            'mt-5 rounded-lg border-l-2 border-primary bg-muted px-4 py-3',
            replyIn ? 'translate-y-0 opacity-100 transition-all duration-500 ease-out' : 'translate-y-2 opacity-0 transition-all duration-[400ms] ease-in',
          )}
        >
          <Line pieces={REPLY} frame={shown} className="font-sans text-sm leading-relaxed" />
        </div>
      </div>
      <ol className="flex gap-2 text-sm" aria-label="Fases">
        {PHASES.map((label, i) => (
          <li
            key={label}
            className={cn(
              'rounded-full px-3 py-1 transition-colors duration-300 ease-out',
              i === phase ? 'bg-primary-foreground font-medium text-primary' : 'text-primary-foreground/60',
            )}
          >
            {label}
          </li>
        ))}
      </ol>
    </figure>
  )
}
