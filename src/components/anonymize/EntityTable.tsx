import { useEffect, useMemo, useState } from 'react'
import { PlusIcon, SearchIcon } from 'lucide-react'
import type { Category, Entity } from '@/core/types'
import { categoryColor, CATEGORIES } from '@/core/categories'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { CategorySelect } from '@/components/CategorySelect'
import { cn } from '@/lib/utils'

interface Props {
  entities: Entity[]
  disabled?: boolean
  focusId?: string
  onToggle: (id: string, on: boolean) => void
  onToggleCategory: (c: Category, on: boolean) => void
  onUpdate: (id: string, patch: Partial<Pick<Entity, 'token' | 'restoreAs'>>) => void
  onAdd: (value: string, category: Category) => void
}

const TOKEN_RE = /^[A-Z0-9_]+$/

/** Campo que solo guarda al salir (evita recalcular la tabla en cada tecla). */
function LazyInput({ value, onCommit, validate, className, ...rest }: { value: string; onCommit: (v: string) => void; validate?: (v: string) => string | null } & Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange'>) {
  const [v, setV] = useState(value)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => setV(value), [value])
  const commit = () => {
    const e = validate?.(v) ?? null
    setErr(e)
    if (!e && v !== value) onCommit(v)
    if (e) setV(value)
  }
  return (
    <Input
      {...rest}
      value={v}
      aria-invalid={!!err}
      title={err ?? undefined}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      className={className}
    />
  )
}

export function EntityTable({ entities, disabled, focusId, onToggle, onToggleCategory, onUpdate, onAdd }: Props) {
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [newValue, setNewValue] = useState('')
  const [newCat, setNewCat] = useState<Category>('PERSONA')

  const groups = useMemo(() => {
    const filter = q.trim().toLowerCase()
    const list = filter
      ? entities.filter((e) => e.token.toLowerCase().includes(filter) || e.variants.some((v) => v.toLowerCase().includes(filter)))
      : entities
    const map = new Map<Category, Entity[]>()
    for (const e of list) map.set(e.category, [...(map.get(e.category) ?? []), e])
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [entities, q])

  useEffect(() => {
    if (!focusId) return
    const el = document.getElementById(`row-${focusId}`)
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    el?.classList.add('ring-2', 'ring-primary')
    const t = setTimeout(() => el?.classList.remove('ring-2', 'ring-primary'), 1200)
    return () => clearTimeout(t)
  }, [focusId])

  const tokenError = (id: string) => (v: string) => {
    const t = v.trim().toUpperCase()
    if (!TOKEN_RE.test(t)) return 'Usa solo mayúsculas, números y guion bajo'
    if (entities.some((e) => e.id !== id && e.token === t)) return 'Esa etiqueta ya está en uso'
    return null
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-2 border-b p-3">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar dato o etiqueta" className="pl-8" aria-label="Buscar" />
        </div>
        <Button variant="outline" onClick={() => setAdding(true)} disabled={disabled}>
          <PlusIcon /> Añadir
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {!groups.length && (
          <p className="p-6 text-center text-sm text-muted-foreground">
            {entities.length ? 'Ningún dato coincide con la búsqueda.' : 'No se ha detectado ningún dato. Selecciona texto en el documento para marcarlo a mano.'}
          </p>
        )}
        {groups.map(([cat, list]) => {
          const allOn = list.every((e) => e.enabled)
          return (
            <section key={cat} className="border-b last:border-b-0">
              <header className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-muted/80 px-3 py-1.5 backdrop-blur">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <span className={cn('size-2.5 rounded-full ring-1', categoryColor(cat))} />
                  {CATEGORIES[cat].label}
                  <span className="font-mono font-normal tabular-nums">{list.length}</span>
                </div>
                <Switch size="sm" checked={allOn} disabled={disabled} onCheckedChange={(v) => onToggleCategory(cat, v)} aria-label={`Activar todos: ${CATEGORIES[cat].label}`} />
              </header>
              <ul>
                {list.map((e) => (
                  <li
                    key={e.id}
                    id={`row-${e.id}`}
                    className={cn('grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 rounded-md px-3 py-2.5 transition-[opacity,box-shadow] duration-150 ease-out', !e.enabled && 'opacity-50')}
                  >
                    <Switch checked={e.enabled} disabled={disabled} onCheckedChange={(v) => onToggle(e.id, v)} className="mt-0.5" aria-label={`Anonimizar ${e.canonical}`} />
                    <div className="min-w-0 space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-medium" title={e.variants.join(' · ')}>
                          {e.canonical}
                        </p>
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{e.count}×</span>
                      </div>
                      {e.variants.length > 1 && (
                        <p className="truncate text-xs text-muted-foreground" title={e.variants.join(' · ')}>
                          También: {e.variants.filter((v) => v !== e.canonical).join(' · ')}
                        </p>
                      )}
                      <div className="grid gap-2 sm:grid-cols-2">
                        <label className="space-y-1">
                          <span className="text-xs text-muted-foreground">Etiqueta</span>
                          <LazyInput
                            value={e.token}
                            disabled={disabled}
                            onCommit={(v) => onUpdate(e.id, { token: v.trim().toUpperCase() })}
                            validate={tokenError(e.id)}
                            className="h-7 font-mono text-xs"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-xs text-muted-foreground">Restaurar como</span>
                          <LazyInput
                            value={e.restoreAs}
                            disabled={disabled}
                            onCommit={(v) => onUpdate(e.id, { restoreAs: v })}
                            validate={(v) => (v.trim() ? null : 'No puede estar vacío')}
                            className="h-7 text-xs"
                          />
                        </label>
                      </div>
                      {e.source === 'ia' && <p className="text-xs text-muted-foreground">Detectado por la IA local</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Añadir un dato a mano</DialogTitle>
            <DialogDescription>Se sustituirá en todo el documento. También puedes seleccionar el texto directamente en el documento.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="new-value">Texto</Label>
              <Input id="new-value" value={newValue} onChange={(e) => setNewValue(e.target.value)} placeholder="p. ej. Carmen" />
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <CategorySelect value={newCat} onChange={setNewCat} className="w-full" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdding(false)}>
              Cancelar
            </Button>
            <Button
              disabled={newValue.trim().length < 2}
              onClick={() => {
                onAdd(newValue, newCat)
                setNewValue('')
                setAdding(false)
              }}
            >
              Añadir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
