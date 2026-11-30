import { Loader2Icon, TriangleAlertIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useAnonymize } from '@/store/anonymize'
import { StartPanel } from './StartPanel'
import { ReviewPanel } from './ReviewPanel'

export function AnonymizeView() {
  const status = useAnonymize((s) => s.status)
  const error = useAnonymize((s) => s.error)
  const reset = useAnonymize((s) => s.reset)
  const ocr = useAnonymize((s) => s.ocr)

  if (status === 'reading' || status === 'analyzing')
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-32 text-muted-foreground">
        <Loader2Icon className="size-6 animate-spin text-primary" />
        {status === 'reading' && ocr ? (
          <div className="w-full max-w-xs space-y-2 text-center">
            <p>
              Es un PDF escaneado: leyendo el texto de las imágenes
              {ocr.pages > 1 ? ` (página ${ocr.page} de ${ocr.pages})` : ''}…
            </p>
            <Progress value={Math.round(ocr.value * 100)} className="h-1.5" />
            <p className="text-xs">Se hace en tu navegador. Puede tardar unos segundos por página.</p>
          </div>
        ) : (
          <p>{status === 'reading' ? 'Leyendo el documento…' : 'Buscando datos sensibles…'}</p>
        )}
      </div>
    )

  if (status === 'error')
    return (
      <div className="mx-auto max-w-xl space-y-4 py-16">
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>No se ha podido abrir el documento</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={reset}>
          Probar con otro archivo
        </Button>
      </div>
    )

  if (status === 'ready') return <ReviewPanel />
  return <StartPanel />
}
