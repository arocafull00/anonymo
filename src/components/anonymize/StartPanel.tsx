import { useState } from 'react'
import { ClipboardPasteIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Dropzone } from '@/components/Dropzone'
import { AiConsentDialog } from '@/components/AiConsentDialog'
import { PROFILE_LIST, PROFILES } from '@/core/profiles'
import type { Category, ProfileId } from '@/core/types'
import { categoryColor } from '@/core/categories'
import { cn } from '@/lib/utils'
import { CONFIG } from '@/config'
import { aiEnabled, useSettings } from '@/store/settings'
import { useAnonymize } from '@/store/anonymize'

/** Una línea de ejemplo en cada paso: el dato real, la etiqueta que ve la IA y el dato restaurado. */
type Piece = string | { t: string; c: Category; token?: boolean }

const STEPS: { title: string; text: string; line: Piece[] }[] = [
  {
    title: 'Anonimiza',
    text: 'Los nombres, DNI, teléfonos… se cambian por etiquetas',
    line: ['Paciente: ', { t: 'Laura Martínez Soto', c: 'PERSONA' }, ' · DNI ', { t: '45678912S', c: 'DNI' }, ' · Tel. ', { t: '634 987 321', c: 'TELEFONO' }],
  },
  {
    title: 'Usa tu IA',
    text: 'Pasa el documento limpio a ChatGPT, Claude o la que prefieras',
    line: [
      'Paciente: ',
      { t: '[PERSONA_1]', c: 'PERSONA', token: true },
      ' · DNI ',
      { t: '[DNI_PERSONA_1]', c: 'DNI', token: true },
      ' · Tel. ',
      { t: '[TELEFONO_PERSONA_1]', c: 'TELEFONO', token: true },
    ],
  },
  {
    title: 'Restaura',
    text: 'Trae la respuesta y Anonymo vuelve a poner los datos reales',
    line: [{ t: 'Laura Martínez Soto', c: 'PERSONA' }, ' refiere ansiedad anticipatoria los lunes. Conviene revisar con ella los cambios de turno.'],
  },
]

export function StartPanel() {
  const profileId = useSettings((s) => s.profileId)
  const setProfile = useSettings((s) => s.setProfile)
  const ai = useSettings((s) => aiEnabled(s, s.profileId))
  const setAi = useSettings((s) => s.setAi)
  const aiConsent = useSettings((s) => s.aiConsent)
  const open = useAnonymize((s) => s.open)
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState('')
  const [pending, setPending] = useState<File | string | null>(null)

  const start = async (input: File | string) => {
    if (ai && !aiConsent) {
      const { isModelCached } = await import('@/ai/client')
      if (!(await isModelCached())) {
        setPending(input)
        return
      }
    }
    void open(input)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-3 text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Usa la IA con documentos confidenciales</h1>
        <p className="mx-auto max-w-xl text-pretty text-muted-foreground">
          Anonymo quita los datos personales antes de que el documento salga de tu ordenador y los vuelve a poner cuando la IA termina. Todo ocurre en tu navegador:
          no se sube nada a ningún servidor.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label className="text-sm font-medium">¿Qué tipo de documento es?</Label>
            <ToggleGroup
              type="single"
              variant="outline"
              value={profileId}
              onValueChange={(v) => v && setProfile(v as ProfileId)}
              className="grid w-full grid-cols-2 sm:grid-cols-4"
            >
              {PROFILE_LIST.map((p) => (
                <ToggleGroupItem key={p.id} value={p.id} className="w-full">
                  {p.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <p className="text-sm text-muted-foreground">{PROFILES[profileId].description}</p>
          </div>

          {pasting ? (
            <div className="space-y-3">
              <Textarea
                autoFocus
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                placeholder="Pega aquí el texto que quieres anonimizar…"
                className="min-h-56 font-serif"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" onClick={() => setPasting(false)}>
                  Cancelar
                </Button>
                <Button disabled={!pasted.trim()} onClick={() => start(pasted)}>
                  Anonimizar texto
                </Button>
              </div>
            </div>
          ) : (
            <>
              <Dropzone onFile={start} title="Arrastra aquí tu documento" hint="Word (.docx), Excel (.xlsx), PDF (también escaneados), CSV, TXT o Markdown" />
              <div className="flex justify-center">
                <Button variant="ghost" size="sm" onClick={() => setPasting(true)}>
                  <ClipboardPasteIcon /> O pega el texto directamente
                </Button>
              </div>
            </>
          )}

          <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-3">
            <Switch id="ai" checked={ai} onCheckedChange={(v) => setAi(profileId, v)} className="mt-0.5" />
            <div className="space-y-0.5">
              <Label htmlFor="ai" className="font-medium">
                Detección avanzada con IA local
              </Label>
              <p className="text-sm text-muted-foreground">
                Encuentra nombres sueltos («su madre, Carmen»), empresas y lugares. Se descarga una vez (unos {CONFIG.modelSizeMb} MB) y funciona dentro del navegador.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <ol className="overflow-hidden rounded-xl border bg-card" aria-label="Cómo funciona">
        {STEPS.map((s, i) => (
          <li key={s.title} className="grid gap-x-8 gap-y-3 border-t px-6 py-5 first:border-t-0 sm:grid-cols-[240px_minmax(0,1fr)] sm:items-baseline">
            <div className="grid grid-cols-[16px_minmax(0,1fr)] items-baseline gap-x-2 gap-y-1">
              <span className="font-mono text-xs text-muted-foreground tabular-nums">{i + 1}</span>
              <p className="text-sm font-medium">{s.title}</p>
              <p className="col-start-2 text-sm text-muted-foreground">{s.text}</p>
            </div>
            <p className="anon-doc">
              {s.line.map((p, j) =>
                typeof p === 'string' ? (
                  <span key={j}>{p}</span>
                ) : (
                  <mark key={j} className={cn('anon-mark ring-1 ring-inset', categoryColor(p.c), p.token && 'font-mono text-[0.82em] font-medium')}>
                    {p.t}
                  </mark>
                ),
              )}
            </p>
          </li>
        ))}
      </ol>

      <p className="text-center text-xs text-muted-foreground">Revisa siempre el resultado: ninguna detección automática es perfecta</p>

      <AiConsentDialog
        open={pending !== null}
        onAccept={() => {
          useSettings.getState().setAiConsent(true)
          const input = pending
          setPending(null)
          if (input !== null) void open(input)
        }}
        onDecline={() => {
          setAi(profileId, false)
          const input = pending
          setPending(null)
          if (input !== null) void open(input)
        }}
        onCancel={() => setPending(null)}
      />
    </div>
  )
}
