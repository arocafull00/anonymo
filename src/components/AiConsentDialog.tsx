import { DownloadIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { CONFIG, isLocalModelHost } from '@/config'

interface Props {
  open: boolean
  onAccept: () => void
  onDecline: () => void
  onCancel: () => void
}

export function AiConsentDialog({ open, onAccept, onDecline, onCancel }: Props) {
  const host = isLocalModelHost() ? 'este mismo servidor' : new URL(CONFIG.modelHost).hostname
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Descargar el modelo de IA local</DialogTitle>
          <DialogDescription>
            Para detectar nombres sueltos, empresas y lugares, Anonymo usa un modelo de IA que funciona dentro de tu navegador.
          </DialogDescription>
        </DialogHeader>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>
            Se descarga <strong className="text-foreground">una sola vez</strong> (unos {CONFIG.modelSizeMb} MB) desde {host} y queda guardado en el navegador.
          </li>
          <li>
            Tu documento <strong className="text-foreground">no se envía</strong>: solo se descarga el modelo, el análisis se hace en tu equipo.
          </li>
          <li>Puedes desactivarlo cuando quieras. Sin él, Anonymo sigue detectando DNI, teléfonos, emails, cuentas y nombres con tratamiento.</li>
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onDecline}>
            Seguir sin IA
          </Button>
          <Button onClick={onAccept}>
            <DownloadIcon /> Descargar y continuar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
