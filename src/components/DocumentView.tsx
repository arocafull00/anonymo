import { memo, useMemo, useRef } from 'react'
import type { Entity } from '@/core/types'
import type { Hit } from '@/core/matcher'
import { categoryColor, CATEGORIES } from '@/core/categories'
import { cn } from '@/lib/utils'

interface Props {
  text: string
  hits: Hit[]
  entities: Entity[]
  /** 'original': resalta el dato real; 'replaced': muestra el texto de sustitución (etiqueta o dato restaurado) */
  mode: 'original' | 'replaced'
  onSelectEntity?: (id: string) => void
  onTextSelect?: (text: string) => void
  className?: string
  emptyHint?: string
}

/** Muestra un documento con los datos resaltados por categoría. */
export const DocumentView = memo(function DocumentView({ text, hits, entities, mode, onSelectEntity, onTextSelect, className, emptyHint }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const byId = useMemo(() => new Map(entities.map((e) => [e.id, e])), [entities])

  const parts = useMemo(() => {
    const out: ({ t: string } | { t: string; e: Entity; orig: string })[] = []
    let last = 0
    for (const h of hits) {
      const e = byId.get(h.entityId)
      if (!e || h.start < last) continue
      if (h.start > last) out.push({ t: text.slice(last, h.start) })
      const orig = text.slice(h.start, h.end)
      out.push({ t: mode === 'original' ? orig : h.to, e, orig })
      last = h.end
    }
    if (last < text.length) out.push({ t: text.slice(last) })
    return out
  }, [text, hits, byId, mode])

  const handleMouseUp = () => {
    if (!onTextSelect) return
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed || !ref.current?.contains(sel.anchorNode)) return
    const value = sel.toString().replace(/\s+/g, ' ').trim()
    if (value.length >= 2 && value.length <= 200) onTextSelect(value)
  }

  if (!text.trim()) return <p className="p-6 text-sm text-muted-foreground">{emptyHint ?? 'Sin contenido.'}</p>

  return (
    <div ref={ref} onMouseUp={handleMouseUp} className={cn('anon-doc', className)}>
      {parts.map((p, i) =>
        'e' in p ? (
          <mark
            key={i}
            title={`${CATEGORIES[p.e.category].label} · ${mode === 'original' ? `[${p.e.token}]` : p.orig}`}
            onClick={onSelectEntity ? () => onSelectEntity(p.e.id) : undefined}
            className={cn(
              'anon-mark ring-1 ring-inset',
              categoryColor(p.e.category),
              mode === 'replaced' && p.t.startsWith('[') && 'font-mono text-[0.82em] font-medium',
              onSelectEntity && 'cursor-pointer hover:brightness-95',
            )}
          >
            {p.t}
          </mark>
        ) : (
          <span key={i}>{p.t}</span>
        ),
      )}
    </div>
  )
})
