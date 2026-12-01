import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ChevronLeftIcon, ChevronRightIcon, FileUpIcon, PlusIcon, RotateCcwIcon, Trash2Icon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Item, ItemActions, ItemContent, ItemGroup, ItemSeparator, ItemTitle } from '@/components/ui/item'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { CategorySelect } from '@/components/CategorySelect'
import { ALL_CATEGORIES, CATEGORIES, type CategoryGroup } from '@/core/categories'
import { PROFILE_LIST } from '@/core/profiles'
import type { Category, ProfileId } from '@/core/types'
import { decodeText } from '@/formats'
import { CONFIG, isLocalModelHost } from '@/config'
import { aiEnabled, isCategoryOn, useSettings } from '@/store/settings'
import { useSessions } from '@/store/sessions'

const GROUP_LABELS: Record<CategoryGroup, string> = {
  identidad: 'Identidad',
  documentos: 'Documentos e identificadores',
  contacto: 'Contacto y direcciones',
  finanzas: 'Datos financieros',
  salud: 'Salud',
  otros: 'Otros',
}

type Section = 'deteccion' | 'siempre' | 'nunca' | 'ia' | 'borrar'

function NeverList() {
  const never = useSettings((s) => s.never)
  const setNever = useSettings((s) => s.setNever)
  const [text, setText] = useState(never.join('\n'))
  useEffect(() => setText(never.join('\n')), [never])
  return (
    <Textarea
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => setNever([...new Set(text.split('\n').map((s) => s.trim()).filter(Boolean))])}
      placeholder={'Un término por línea, p. ej.:\nClínica Bienestar\nJuzgado de Primera Instancia'}
      className="min-h-32"
    />
  )
}

export function SettingsView() {
  const s = useSettings()
  const clearSessions = useSessions((x) => x.clear)
  const [profile, setProfile] = useState<ProfileId>(s.profileId)
  const [term, setTerm] = useState('')
  const [termCat, setTermCat] = useState<Category>('PERSONA')
  const [wipe, setWipe] = useState(false)
  const [section, setSection] = useState<Section | null>(null)
  const listInput = useRef<HTMLInputElement>(null)

  const addTerms = (terms: { term: string; category: Category }[]) => {
    const existing = new Set(s.always.map((t) => t.term.toLowerCase()))
    const fresh = terms.filter((t) => t.term.trim().length >= 2 && !existing.has(t.term.trim().toLowerCase()))
    s.setAlways([...s.always, ...fresh.map((t) => ({ ...t, term: t.term.trim() }))])
    return fresh.length
  }

  const importList = async (file: File) => {
    const text = decodeText(await file.arrayBuffer())
    const byLabel = new Map(ALL_CATEGORIES.flatMap((c) => [[c.toLowerCase(), c] as const, [CATEGORIES[c].label.toLowerCase(), c] as const]))
    const rows = text
      .split(/\r?\n/)
      .map((l) => l.split(/[;,\t]/).map((x) => x.replace(/^"|"$/g, '').trim()))
      .filter((r) => r[0])
    const n = addTerms(rows.map((r) => ({ term: r[0], category: byLabel.get((r[1] ?? '').toLowerCase()) ?? termCat })))
    toast.success(`${n} términos añadidos`)
  }

  const groups = ALL_CATEGORIES.reduce<Record<string, Category[]>>((acc, c) => {
    ;(acc[CATEGORIES[c].group] ??= []).push(c)
    return acc
  }, {})

  const sections: { id: Section; title: string; value?: string; destructive?: boolean }[] = [
    { id: 'deteccion', title: 'Qué se detecta en cada perfil', value: `${PROFILE_LIST.length} perfiles` },
    { id: 'siempre', title: 'Anonimizar siempre', value: `${s.always.length} términos` },
    { id: 'nunca', title: 'No anonimizar nunca', value: `${s.never.length} términos` },
    { id: 'ia', title: 'IA local', value: `${CONFIG.modelSizeMb} MB` },
    { id: 'borrar', title: 'Borrar todos los datos', destructive: true },
  ]
  const current = sections.find((x) => x.id === section)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {!current ? (
        <>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Ajustes</h1>
            <p className="text-sm text-muted-foreground">Se guardan solo en este navegador.</p>
          </div>
          <ItemGroup className="gap-0 overflow-hidden rounded-lg border">
            {sections.map((x, i) => (
              <div key={x.id}>
                {i > 0 && <ItemSeparator className="my-0" />}
                <Item asChild className="rounded-none text-left hover:bg-muted">
                  <button type="button" onClick={() => setSection(x.id)}>
                    <ItemContent>
                      <ItemTitle className={x.destructive ? 'text-destructive' : undefined}>{x.title}</ItemTitle>
                    </ItemContent>
                    <ItemActions>
                      {x.value && <span className="text-sm text-muted-foreground">{x.value}</span>}
                      <ChevronRightIcon className="size-4 text-muted-foreground" />
                    </ItemActions>
                  </button>
                </Item>
              </div>
            ))}
          </ItemGroup>
        </>
      ) : (
        <>
          <div className="space-y-2">
            <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setSection(null)}>
              <ChevronLeftIcon /> Ajustes
            </Button>
            <h1 className="text-2xl font-semibold tracking-tight">{current.title}</h1>
          </div>

          {section === 'deteccion' && (
            <div className="space-y-5">
              <p className="text-sm text-muted-foreground">Activa o desactiva tipos de dato. Por ejemplo, las fechas normales están desactivadas porque suelen hacer falta para el análisis.</p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ToggleGroup type="single" variant="outline" value={profile} onValueChange={(v) => v && setProfile(v as ProfileId)}>
              {PROFILE_LIST.map((p) => (
                <ToggleGroupItem key={p.id} value={p.id}>
                  {p.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Button variant="ghost" size="sm" onClick={() => s.resetCategories(profile)}>
              <RotateCcwIcon /> Valores por defecto
            </Button>
          </div>
          {Object.entries(groups).map(([g, cats]) => (
            <fieldset key={g} className="space-y-2">
              <legend className="text-sm font-medium">{GROUP_LABELS[g as CategoryGroup]}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {cats.map((c) => (
                  <label key={c} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={isCategoryOn(s, profile, c)} onCheckedChange={(v) => s.setCategory(profile, c, v === true)} />
                    {CATEGORIES[c].label}
                    {CATEGORIES[c].example && <span className="truncate text-xs text-muted-foreground">{CATEGORIES[c].example}</span>}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-3">
            <Switch id="ai-profile" checked={aiEnabled(s, profile)} onCheckedChange={(v) => s.setAi(profile, v)} className="mt-0.5" />
            <Label htmlFor="ai-profile" className="block space-y-0.5">
              <span className="font-medium">IA local en este perfil</span>
              <span className="block text-sm font-normal text-muted-foreground">Detecta nombres sueltos, organizaciones y lugares que las reglas no encuentran.</span>
            </Label>
          </div>
            </div>
          )}

          {section === 'siempre' && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
            Nombres que quieres tapar en cualquier documento: tu lista de pacientes, clientes o deudores. Se detectan siempre, aunque las reglas no los vean.
          </p>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (addTerms([{ term, category: termCat }])) setTerm('')
            }}
          >
            <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="p. ej. Laura Martínez" className="min-w-48 flex-1" aria-label="Término" />
            <CategorySelect value={termCat} onChange={setTermCat} />
            <Button type="submit" disabled={term.trim().length < 2}>
              <PlusIcon /> Añadir
            </Button>
            <Button type="button" variant="outline" onClick={() => listInput.current?.click()}>
              <FileUpIcon /> Importar CSV
            </Button>
            <input
              ref={listInput}
              type="file"
              accept=".csv,.txt,.tsv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void importList(f)
                e.target.value = ''
              }}
            />
          </form>
          <p className="text-xs text-muted-foreground">CSV: un término por línea y, opcionalmente, su tipo en la segunda columna (Persona, Organización, Email…).</p>
          {s.always.length > 0 && (
            <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border">
              {s.always.map((t, i) => (
                <li key={`${t.term}-${i}`} className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm">
                  <span className="truncate">{t.term}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{CATEGORIES[t.category].label}</span>
                    <Button size="icon-xs" variant="ghost" aria-label={`Quitar ${t.term}`} onClick={() => s.setAlways(s.always.filter((_, j) => j !== i))}>
                      <XIcon />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
            </div>
          )}

          {section === 'nunca' && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Falsos positivos que prefieres dejar visibles: el nombre de tu propia clínica o despacho, términos técnicos…</p>
              <NeverList />
            </div>
          )}

          {section === 'ia' && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
            Modelo <code className="text-xs">{CONFIG.modelId}</code> (unos {CONFIG.modelSizeMb} MB), servido desde {isLocalModelHost() ? 'este mismo servidor' : new URL(CONFIG.modelHost).hostname}.
            Se guarda en la caché del navegador tras la primera descarga.
          </p>
          <Button
            variant="outline"
            onClick={async () => {
              const { clearModelCache } = await import('@/ai/client')
              await clearModelCache()
              s.setAiConsent(false)
              toast.success('Modelo eliminado de la caché')
            }}
          >
            <Trash2Icon /> Borrar el modelo descargado
          </Button>
            </div>
          )}

          {section === 'borrar' && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Elimina el historial, las listas y los ajustes guardados en este navegador.</p>
              <Button variant="destructive" onClick={() => setWipe(true)}>
                <Trash2Icon /> Borrar todo
              </Button>
            </div>
          )}
        </>
      )}

      <Dialog open={wipe} onOpenChange={setWipe}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Borrar todos los datos de Anonymo?</DialogTitle>
            <DialogDescription>Se borrarán el historial de tablas, las listas y los ajustes de este navegador. No podrás restaurar documentos anteriores. No se puede deshacer.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWipe(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                clearSessions()
                s.resetAll()
                const { clearModelCache } = await import('@/ai/client')
                await clearModelCache()
                setWipe(false)
                toast.success('Datos borrados')
              }}
            >
              Borrar todo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
