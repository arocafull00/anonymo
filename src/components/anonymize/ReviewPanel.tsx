import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeftIcon, CopyIcon, DownloadIcon, Loader2Icon, MousePointerClickIcon,TriangleAlertIcon, XIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ClaudeIcon, OpenAIIcon } from '@/components/ui/brand-icons'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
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

const AI_TARGETS = {
  chatgpt: { label: 'ChatGPT', url: 'https://chatgpt.com/?q=', Icon: OpenAIIcon },
  claude: { label: 'Claude', url: 'https://claude.ai/new?q=', Icon: ClaudeIcon },
} as const

const MAX_URL_PROMPT = 50000

const PASTE_KEYS = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘V' : 'Ctrl+V'

const KIND_LABEL ={ docx: 'Word', xlsx: 'Excel', pdf: 'PDF', csv: 'CSV', text: 'Texto', markdown: 'Markdown' } as const

export function ReviewPanel() {
  const st = useAnonymize()
  const doc = st.doc!
  const [focusId, setFocusId] = useState<string>()
  const [selection, setSelection] = useState<string | null>(null)
  const [selCat, setSelCat] = useState<Category>('PERSONA')
  const [busy, setBusy] = useState(false)
  const [pasteIn, setPasteIn] = useState<keyof typeof AI_TARGETS | null>(null)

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

  const openIn = async (ai: keyof typeof AI_TARGETS) => {
    const text = anonymizer(st.entities).replace(doc.text)
    const copied = await copyText(text)
    const q = encodeURIComponent(text)
    if (q.length <= MAX_URL_PROMPT) {
      window.open(AI_TARGETS[ai].url + q, '_blank', 'noopener')
      st.markSaved()
    } else if (copied) setPasteIn(ai)
    else toast.error('El texto es demasiado largo y no se pudo copiar', { description: `Descarga el documento anonimizado y adjúntalo en ${AI_TARGETS[ai].label}.` })
  }

  const openToPaste = () => {
    window.open(AI_TARGETS[pasteIn!].url.split('?')[0], '_blank', 'noopener')
    st.markSaved()
    setPasteIn(null)
  }

  return (
    <div className="space-y-4">
      <Dialog open={pasteIn !== null} onOpenChange={(open) => !open && setPasteIn(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Texto copiado</DialogTitle>
            <DialogDescription>
              Es demasiado largo para enviarlo en el enlace. Al abrir {pasteIn && AI_TARGETS[pasteIn].label}, pégalo con {PASTE_KEYS}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={openToPaste}>Abrir {pasteIn && AI_TARGETS[pasteIn].label}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
          {(Object.keys(AI_TARGETS) as (keyof typeof AI_TARGETS)[]).map((ai) => {
            const { label, Icon } = AI_TARGETS[ai]
            return (
              <Button key={ai} variant="outline" onClick={() => openIn(ai)} disabled={aiBusy}>
                <Icon /> Abrir en {label}
              </Button>
            )
          })}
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
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex min-h-[50vh] flex-col overflow-hidden rounded-xl border bg-card lg:h-[calc(100vh-14rem)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5">
            <h3 className="text-sm font-semibold">Original</h3>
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
              mode="original"
              onSelectEntity={setFocusId}
              onTextSelect={aiBusy ? undefined : setSelection}
            />
          </div>
        </section>

        <section className="flex min-h-[50vh] flex-col overflow-hidden rounded-xl border bg-card lg:h-[calc(100vh-14rem)]">
          <div className="border-b px-3 py-2.5">
            <h3 className="text-sm font-semibold">Anonimizado</h3>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-8 sm:py-6">
            <DocumentView text={doc.text} hits={hits} entities={st.entities} mode="replaced" onSelectEntity={setFocusId} />
          </div>
        </section>
      </div>

      <div>
        <aside className="flex max-h-[70vh] flex-col overflow-hidden rounded-xl border bg-card">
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
