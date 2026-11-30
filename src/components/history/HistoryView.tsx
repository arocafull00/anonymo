import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { DownloadIcon, EyeIcon, FileUpIcon, LockIcon, Trash2Icon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { Session } from '@/core/types'
import { CATEGORIES, categoryColor } from '@/core/categories'
import { PROFILES } from '@/core/profiles'
import { decryptJSON, encryptJSON, isAnonymoPayload, type EncryptedPayload } from '@/core/crypto'
import { formatDate, saveBlob } from '@/lib/download'
import { cn } from '@/lib/utils'
import { useSessions } from '@/store/sessions'

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
    .slice(0, 40) || 'tabla'

export function HistoryView() {
  const { sessions, remove, clear, upsert } = useSessions()
  const [viewing, setViewing] = useState<Session | null>(null)
  const [exporting, setExporting] = useState<Session[] | null>(null)
  const [password, setPassword] = useState('')
  const [plain, setPlain] = useState(false)
  const [importing, setImporting] = useState<EncryptedPayload | null>(null)
  const [importPwd, setImportPwd] = useState('')
  const [confirm, setConfirm] = useState<{ title: string; text: string; run: () => void } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const doExport = async () => {
    if (!exporting) return
    const data = { sessions: exporting }
    const payload = plain ? { format: 'anonymo', version: 1, encrypted: false, data } : await encryptJSON(data, password)
    const name = exporting.length === 1 ? slug(exporting[0].name) : `historial-${new Date().toISOString().slice(0, 10)}`
    saveBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `${name}.anonymo.json`)
    setExporting(null)
    setPassword('')
    setPlain(false)
    toast.success('Tabla exportada')
  }

  const addImported = (data: { sessions?: Session[] }) => {
    const list = data.sessions ?? []
    for (const s of list) upsert(s)
    toast.success(list.length === 1 ? 'Tabla importada' : `${list.length} tablas importadas`)
  }

  const onImportFile = async (file: File) => {
    try {
      const json = JSON.parse(await file.text())
      if (!isAnonymoPayload(json)) throw new Error('No es un archivo de Anonymo')
      if (json.encrypted) setImporting(json)
      else addImported(json.data as { sessions?: Session[] })
    } catch (e) {
      toast.error('No se pudo importar', { description: e instanceof Error ? e.message : String(e) })
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Historial</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Tablas de correspondencias guardadas en este navegador. Contienen los datos reales: expórtalas cifradas si necesitas llevarlas a otro equipo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => fileInput.current?.click()}>
            <FileUpIcon /> Importar
          </Button>
          <Button variant="outline" disabled={!sessions.length} onClick={() => setExporting(sessions)}>
            <DownloadIcon /> Exportar todo
          </Button>
          <Button
            variant="destructive"
            disabled={!sessions.length}
            onClick={() => setConfirm({ title: 'Borrar todo el historial', text: `Se borrarán ${sessions.length} tablas de este navegador. Sin ellas no podrás restaurar esos documentos. No se puede deshacer.`, run: clear })}
          >
            <Trash2Icon /> Borrar todo
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void onImportFile(f)
              e.target.value = ''
            }}
          />
        </div>
      </div>

      {!sessions.length ? (
        <div className="rounded-xl border border-dashed bg-card p-12 text-center text-muted-foreground">
          Aún no hay tablas. Se guardan al descargar o copiar un documento anonimizado.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Documento</TableHead>
                <TableHead className="hidden sm:table-cell">Perfil</TableHead>
                <TableHead className="hidden md:table-cell">Fecha</TableHead>
                <TableHead className="text-right">Datos</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="max-w-64 truncate font-medium">{s.name}</TableCell>
                  <TableCell className="hidden sm:table-cell">{PROFILES[s.profileId]?.label}</TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{formatDate(s.updatedAt)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.entities.filter((e) => e.enabled).length}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button size="icon-sm" variant="ghost" onClick={() => setViewing(s)} aria-label="Ver tabla">
                        <EyeIcon />
                      </Button>
                      <Button size="icon-sm" variant="ghost" onClick={() => setExporting([s])} aria-label="Exportar">
                        <DownloadIcon />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Borrar"
                        onClick={() => setConfirm({ title: 'Borrar esta tabla', text: `Ya no podrás restaurar «${s.name}» en este navegador. No se puede deshacer.`, run: () => remove(s.id) })}
                      >
                        <Trash2Icon />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="truncate">{viewing?.name}</DialogTitle>
            <DialogDescription>Correspondencias de este documento.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Etiqueta</TableHead>
                  <TableHead>Se restaura como</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {viewing?.entities
                  .filter((e) => e.enabled)
                  .map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>
                        <span className={cn('anon-mark font-mono text-xs ring-1 ring-inset', categoryColor(e.category))} title={CATEGORIES[e.category].label}>
                          [{e.token}]
                        </span>
                      </TableCell>
                      <TableCell className="max-w-72 truncate">{e.restoreAs}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!exporting} onOpenChange={(o) => !o && setExporting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Exportar {exporting?.length === 1 ? 'tabla' : `${exporting?.length} tablas`}</DialogTitle>
            <DialogDescription>El archivo contiene los datos reales. Protégelo con una contraseña: sin ella no se puede abrir.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pwd">Contraseña</Label>
              <Input id="pwd" type="password" autoComplete="new-password" value={password} disabled={plain} onChange={(e) => setPassword(e.target.value)} />
              {!plain && password.length > 0 && password.length < 8 && <p className="text-xs text-destructive">Usa al menos 8 caracteres.</p>}
            </div>
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={plain} onCheckedChange={(v) => setPlain(v === true)} className="mt-0.5" />
              <span>
                Exportar sin cifrar <span className="text-muted-foreground">(cualquiera que tenga el archivo verá los datos)</span>
              </span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExporting(null)}>
              Cancelar
            </Button>
            <Button disabled={!plain && password.length < 8} onClick={doExport}>
              <LockIcon /> Exportar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!importing} onOpenChange={(o) => !o && setImporting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archivo protegido</DialogTitle>
            <DialogDescription>Escribe la contraseña con la que se exportó.</DialogDescription>
          </DialogHeader>
          <Input type="password" autoFocus value={importPwd} onChange={(e) => setImportPwd(e.target.value)} aria-label="Contraseña" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setImporting(null)}>
              Cancelar
            </Button>
            <Button
              disabled={!importPwd}
              onClick={async () => {
                try {
                  addImported(await decryptJSON<{ sessions?: Session[] }>(importing!, importPwd))
                  setImporting(null)
                  setImportPwd('')
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : String(e))
                }
              }}
            >
              Importar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirm?.title}</DialogTitle>
            <DialogDescription>{confirm?.text}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                confirm?.run()
                setConfirm(null)
              }}
            >
              Borrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {sessions.length > 0 && (
        <p className="text-xs text-muted-foreground">
          <Badge variant="outline" className="mr-1.5">
            Consejo
          </Badge>
          Borrar los datos del navegador también borra este historial. Exporta las tablas que necesites conservar.
        </p>
      )}
    </div>
  )
}
