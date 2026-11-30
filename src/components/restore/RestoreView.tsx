import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeftIcon, CheckCircle2Icon, ClipboardPasteIcon, CopyIcon, DownloadIcon, HistoryIcon, TriangleAlertIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Dropzone } from '@/components/Dropzone'
import { DocumentView } from '@/components/DocumentView'
import { copyText, formatDate, saveBlob } from '@/lib/download'
import { useRestore } from '@/store/restore'
import { useSessions } from '@/store/sessions'

export function RestoreView({ onGoHistory }: { onGoHistory: () => void }) {
  const st = useRestore()
  const sessions = useSessions((s) => s.sessions)
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState('')
  const session = sessions.find((s) => s.id === st.sessionId)
  const entities = useMemo(() => session?.entities ?? [], [session])

  if (!sessions.length)
    return (
      <div className="mx-auto max-w-xl space-y-4 py-16 text-center">
        <HistoryIcon className="mx-auto size-8 text-muted-foreground" />
        <h2 className="text-xl font-semibold">Todavía no hay ninguna tabla guardada</h2>
        <p className="text-muted-foreground">
          Para restaurar, primero anonimiza un documento y descárgalo o cópialo: la tabla de correspondencias se guarda sola en este navegador. Si la tienes exportada de
          otro equipo, impórtala desde el Historial.
        </p>
        <Button variant="outline" onClick={onGoHistory}>
          Ir al Historial
        </Button>
      </div>
    )

  if (!st.doc)
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">Restaurar los datos reales</h1>
          <p className="text-muted-foreground">Trae lo que te ha devuelto la IA: Anonymo cambia las etiquetas ([PERSONA_1]…) por los datos originales.</p>
        </div>
        <Card>
          <CardContent className="space-y-4">
            {pasting ? (
              <div className="space-y-3">
                <Textarea autoFocus value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Pega aquí la respuesta de la IA…" className="min-h-56 font-serif" />
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setPasting(false)}>
                    Cancelar
                  </Button>
                  <Button disabled={!pasted.trim()} onClick={() => st.open(pasted)}>
                    Restaurar texto
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <Dropzone onFile={(f) => st.open(f)} title="Arrastra aquí el documento de la IA" hint="Word, Excel, CSV, TXT o Markdown con etiquetas" />
                <div className="flex justify-center">
                  <Button variant="ghost" size="sm" onClick={() => setPasting(true)}>
                    <ClipboardPasteIcon /> O pega la respuesta directamente
                  </Button>
                </div>
              </>
            )}
            {st.status === 'error' && (
              <Alert variant="destructive">
                <TriangleAlertIcon />
                <AlertTitle>No se ha podido abrir</AlertTitle>
                <AlertDescription>{st.error}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      </div>
    )

  const restoredText = st.output?.text ?? st.doc.text

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Volver"
            onClick={() => {
              st.reset()
              setPasted('')
              setPasting(false)
            }}
          >
            <ArrowLeftIcon />
          </Button>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold">{st.doc.name}</h2>
            <p className="text-sm text-muted-foreground">{st.hits.length} etiquetas restauradas</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!st.output}
            onClick={async () => ((await copyText(restoredText)) ? toast.success('Texto restaurado copiado') : toast.error('No se pudo copiar'))}
          >
            <CopyIcon /> Copiar texto
          </Button>
          <Button disabled={!st.output} onClick={() => st.output && saveBlob(st.output.blob, st.output.filename)}>
            <DownloadIcon /> Descargar restaurado
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
        <div className="min-w-64 flex-1 space-y-1.5">
          <Label>Tabla de correspondencias</Label>
          <Select value={st.sessionId ?? ''} onValueChange={(v) => st.setSession(v)}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Elige de qué documento viene" />
            </SelectTrigger>
            <SelectContent>
              {sessions.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} · {formatDate(s.updatedAt)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {st.sessionSource === 'archivo' && (
          <p className="flex items-center gap-1.5 pb-2 text-sm text-success">
            <CheckCircle2Icon className="size-4" /> Reconocida automáticamente por el archivo
          </p>
        )}
        {st.sessionSource === 'etiquetas' && <p className="pb-2 text-sm text-muted-foreground">Elegida por las etiquetas que aparecen. Cámbiala si no es la correcta.</p>}
      </div>

      {!session && (
        <Alert>
          <TriangleAlertIcon />
          <AlertTitle>No se ha reconocido la tabla</AlertTitle>
          <AlertDescription>Elige arriba de qué documento viene este texto.</AlertDescription>
        </Alert>
      )}
      {session && st.unknown.length > 0 && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>Hay etiquetas que no están en la tabla</AlertTitle>
          <AlertDescription>
            {st.unknown.join(', ')}. Puede que la IA las haya inventado o cambiado, o que el texto venga de otro documento.
          </AlertDescription>
        </Alert>
      )}

      <section className="rounded-xl border bg-card px-5 py-4 sm:px-8 sm:py-6">
        <DocumentView text={st.doc.text} hits={st.hits} entities={entities} mode="replaced" />
      </section>
    </div>
  )
}
