import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeftIcon, CopyIcon, DownloadIcon, Loader2Icon, MousePointerClickIcon,TriangleAlertIcon, XIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DocumentView } from '@/components/DocumentView'
import { CategorySelect } from '@/components/CategorySelect'
import { EntityTable } from './EntityTable'
import { anonymizer } from '@/core/matcher'
import { PROFILES } from '@/core/profiles'
import type { Category } from '@/core/types'
import { CONFIG } from '@/config'
import { exportAnonymized } from '@/formats'
import { copyText, saveBlob } from '@/lib/download'
import { useAnonymize } from '@/store/anonymize'

const KIND_LABEL = { docx: 'Word', xlsx: 'Excel', pdf: 'PDF', csv: 'CSV', text: 'Texto', markdown: 'Markdown' } as const

export function ReviewPanel() {
  const st = useAnonymize()
  const doc = st.doc!
  const [view, setView] = useState<'original' | 'replaced'>('original')
  const [focusId, setFocusId] = useState<string>()
  const [selection, setSelection] = useState<string | null>(null)
  const [selCat, setSelCat] = useState<Category>('PERSONA')
  const [busy, setBusy] = useState(false)

  const hits = useMemo(() => anonymizer(st.entities).find(doc.text), [st.entities, doc.text])
  const active = st.entities.filter((e) => e.enabled)
  const aiBusy = st.ai === 'downloading' || st.ai === 'running'

  const download = async () => {
    setBusy(true)
    try {
      const out = await exportAnonymized(doc, st.entities, st.sessionId)
      saveBlob(out.blob, out.filename)
      st.markSaved()
      toast.success('Documento anonimizado descargado', { description: 'La tabla de correspondencias se ha guardado en el Historial de este navegador.' })
    } catch (e) {
      toast.error('No se pudo generar el archivo', { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    const ok = await copyText(anonymizer(st.entities).replace(doc.text))
    if (ok) {
      st.markSaved()
      toast.success('Texto anonimizado copiado', { description: 'Pégalo en tu IA. La tabla se ha guardado en el Historial.' })
    } else toast.error('No se pudo copiar al portapapeles')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="icon" onClick={st.reset} aria-label="Volver">
            <ArrowLeftIcon />
          </Button>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold">{doc.name}</h2>
            <p className="text-sm text-muted-foreground">
              {KIND_LABEL[doc.kind]} · perfil {PROFILES[st.profileId].label} · {active.length} datos · {hits.length} sustituciones
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={copy} disabled={aiBusy}>
            <CopyIcon /> Copiar texto
          </Button>
          <Button onClick={download} disabled={busy || aiBusy}>
            {busy ? <Loader2Icon className="animate-spin" /> : <DownloadIcon />}
            Descargar {doc.kind === 'pdf' ? '(.txt)' : 'anonimizado'}
          </Button>
        </div>
      </div>

      {aiBusy && (
        <Alert>
          <Loader2Icon className="animate-spin" />
          <AlertTitle>
            {st.ai === 'downloading' ? `Descargando el modelo de IA local (unos ${CONFIG.modelSizeMb} MB, solo la primera vez)…` : 'La IA local está revisando el documento…'}
          </AlertTitle>
          <AlertDescription>
            <Progress value={Math.round(st.aiProgress * 100)} className="mt-1 h-1.5" />
            <span className="text-xs">Mientras tanto puedes revisar el documento. La tabla se actualizará al terminar.</span>
          </AlertDescription>
        </Alert>
      )}
      {st.ai === 'error' && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>No se pudo usar la IA local</AlertTitle>
          <AlertDescription>{st.aiError}. Se han aplicado solo los patrones y las reglas: revisa los nombres sueltos a mano.</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <section className="flex min-h-[60vh] flex-col overflow-hidden rounded-xl border bg-card lg:h-[calc(100vh-14rem)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b p-2 pl-3">
            <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
              <TabsList>
                <TabsTrigger value="original">Original</TabsTrigger>
                <TabsTrigger value="replaced">Anonimizado</TabsTrigger>
              </TabsList>
            </Tabs>
            <p className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
              <MousePointerClickIcon className="size-3.5" /> Selecciona texto para marcarlo como dato sensible
            </p>
          </div>
          {selection && (
            <div className="flex flex-wrap items-center gap-2 border-b bg-primary/5 px-3 py-2 text-sm">
              <span className="text-muted-foreground">Marcar</span>
              <Badge variant="outline" className="max-w-56 truncate font-normal">
                {selection}
              </Badge>
              <span className="text-muted-foreground">como</span>
              <CategorySelect value={selCat} onChange={setSelCat} size="sm" />
              <Button
                size="sm"
                onClick={() => {
                  st.addManual(selection, selCat)
                  setSelection(null)
                  window.getSelection()?.removeAllRanges()
                }}
              >
                Añadir
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => setSelection(null)} aria-label="Cancelar">
                <XIcon />
              </Button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-8 sm:py-6">
            <DocumentView
              text={doc.text}
              hits={hits}
              entities={st.entities}
              mode={view}
              onSelectEntity={setFocusId}
              onTextSelect={aiBusy ? undefined : setSelection}
            />
          </div>
        </section>

        <aside className="flex max-h-[80vh] flex-col overflow-hidden rounded-xl border bg-card lg:h-[calc(100vh-14rem)] lg:max-h-none">
          <div className="border-b px-3 py-2.5">
            <h3 className="text-sm font-semibold">Tabla de correspondencias</h3>
            <p className="text-xs text-muted-foreground">Desactiva lo que no quieras ocultar y edita cómo se restaura cada dato.</p>
          </div>
          <EntityTable
            entities={st.entities}
            disabled={aiBusy}
            focusId={focusId}
            onToggle={st.toggle}
            onToggleCategory={st.toggleCategory}
            onUpdate={st.update}
            onAdd={st.addManual}
          />
        </aside>
      </div>
    </div>
  )
}
