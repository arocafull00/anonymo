import { useEffect, useRef, useState } from 'react'
import { ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, FileSpreadsheetIcon, FileTextIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { AiConsentDialog } from '@/components/AiConsentDialog'
import { PROFILE_LIST } from '@/core/profiles'
import type { ProfileId } from '@/core/types'
import { ACCEPT } from '@/formats'
import { cn } from '@/lib/utils'
import { CONFIG } from '@/config'
import { aiEnabled, useSettings } from '@/store/settings'
import { useAnonymize } from '@/store/anonymize'
import { UseCases } from './UseCases'
import legalUrl from '../../../ejemplos/legal-demanda.docx?url'
import saludUrl from '../../../ejemplos/psico-nota-sesion.docx?url'
import finanzasUrl from '../../../ejemplos/finanzas-operaciones.xlsx?url'

const EXAMPLES: { label: string; url: string; file: string; profile: ProfileId }[] = [
  { label: 'Demanda', url: legalUrl, file: 'legal-demanda.docx', profile: 'legal' },
  { label: 'Nota clínica', url: saludUrl, file: 'psico-nota-sesion.docx', profile: 'salud' },
  { label: 'Operaciones', url: finanzasUrl, file: 'finanzas-operaciones.xlsx', profile: 'finanzas' },
]

const isEditable = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')

const textLink = 'font-medium text-foreground underline decoration-foreground/20 underline-offset-4 transition-colors hover:decoration-foreground disabled:opacity-50'

const option = (selected: boolean) =>
  cn(
    'w-full rounded-xl border-2 bg-card px-5 text-left transition-[border-color,background-color,scale] duration-150 ease-out active:scale-[0.98]',
    selected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40',
  )

export function StartPanel() {
  const profileId = useSettings((s) => s.profileId)
  const setProfile = useSettings((s) => s.setProfile)
  const ai = useSettings((s) => aiEnabled(s, s.profileId))
  const setAi = useSettings((s) => s.setAi)
  const open = useAnonymize((s) => s.open)
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState('')
  const [staged, setStaged] = useState<File | string | null>(null)
  const [step, setStep] = useState<1 | 2>(1)
  const [pending, setPending] = useState<File | string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [loadingExample, setLoadingExample] = useState<string | null>(null)
  const depth = useRef(0)
  const input = useRef<HTMLInputElement>(null)

  const stage = (value: File | string, step: 1 | 2 = 1) => {
    setStaged(value)
    setStep(step)
    setPasting(false)
  }

  const run = async () => {
    if (staged === null) return
    const s = useSettings.getState()
    if (aiEnabled(s, s.profileId) && !s.aiConsent) {
      const { isModelCached } = await import('@/ai/client')
      if (!(await isModelCached())) {
        setPending(staged)
        return
      }
    }
    void open(staged)
  }

  useEffect(() => {
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth.current += 1
      setDragging(true)
    }
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setDragging(false)
    }
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault()
    }
    const onDrop = (e: DragEvent) => {
      depth.current = 0
      setDragging(false)
      e.preventDefault()
      const f = e.dataTransfer?.files?.[0]
      if (f) stage(f)
    }
    const onPaste = (e: ClipboardEvent) => {
      if (isEditable(e.target)) return
      const f = e.clipboardData?.files?.[0]
      const text = e.clipboardData?.getData('text/plain') ?? ''
      if (!f && !text.trim()) return
      e.preventDefault()
      stage(f ?? text)
    }
    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('dragover', onOver)
    window.addEventListener('drop', onDrop)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('paste', onPaste)
    }
  }, [])

  const openExample = async (ex: (typeof EXAMPLES)[number]) => {
    setLoadingExample(ex.file)
    try {
      const blob = await (await fetch(ex.url)).blob()
      setProfile(ex.profile)
      stage(new File([blob], ex.file, { type: blob.type }), 2)
    } finally {
      setLoadingExample(null)
    }
  }

  const overlay = (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none fixed inset-3 z-50 flex items-center justify-center rounded-3xl border-2 border-dashed border-primary bg-background/85 backdrop-blur-sm transition-opacity ease-out',
        dragging ? 'opacity-100 duration-200' : 'opacity-0 duration-150',
      )}
    >
      <p className="text-2xl font-semibold tracking-tight">Suéltalo</p>
    </div>
  )

  const consent = (
    <AiConsentDialog
      open={pending !== null}
      onAccept={() => {
        useSettings.getState().setAiConsent(true)
        const value = pending
        setPending(null)
        if (value !== null) void open(value)
      }}
      onDecline={() => {
        setAi(useSettings.getState().profileId, false)
        const value = pending
        setPending(null)
        if (value !== null) void open(value)
      }}
      onCancel={() => setPending(null)}
    />
  )

  if (staged !== null) {
    const name = typeof staged === 'string' ? 'Texto pegado' : staged.name
    return (
      <div className="mx-auto max-w-xl space-y-8 py-6 sm:py-12">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => (step === 2 ? setStep(1) : setStaged(null))}
            className="-ml-2 flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeftIcon className="size-4" /> Atrás
          </button>
          <p className="truncate text-sm text-muted-foreground">{name}</p>
        </div>

        <div className="grid grid-cols-2 gap-2" aria-hidden>
          {[1, 2].map((n) => (
            <div key={n} className="h-1 overflow-hidden rounded-full bg-border">
              <div className={cn('h-full origin-left bg-primary transition-transform duration-300 ease-out', n <= step ? 'scale-x-100' : 'scale-x-0')} />
            </div>
          ))}
        </div>

        {step === 1 ? (
          <div key="tipo" className="animate-in fade-in slide-in-from-right-4 space-y-5 duration-200 ease-out">
            <h2 className="text-2xl font-semibold tracking-tight">¿Qué tipo de documento es?</h2>
            <div className="grid grid-cols-2 gap-3">
              {PROFILE_LIST.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setProfile(p.id)
                    setStep(2)
                  }}
                  className={cn(option(p.id === profileId), 'h-20 text-base font-medium')}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div key="deteccion" className="animate-in fade-in slide-in-from-right-4 space-y-5 duration-200 ease-out">
            <h2 className="text-2xl font-semibold tracking-tight">¿Qué detección quieres?</h2>
            <div className="space-y-3">
              <button type="button" onClick={() => setAi(profileId, false)} className={cn(option(!ai), 'py-4')}>
                <p className="font-medium">Rápida</p>
                <p className="text-sm text-muted-foreground">DNI, teléfonos, emails, cuentas bancarias…</p>
              </button>
              <button type="button" onClick={() => setAi(profileId, true)} className={cn(option(ai), 'py-4')}>
                <p className="font-medium">Avanzada con IA local</p>
                <p className="text-sm text-muted-foreground">También nombres sueltos, empresas y lugares · {CONFIG.modelSizeMb} MB la primera vez</p>
              </button>
            </div>
            <button type="button" onClick={() => void run()} className="btn-cta h-12 w-full rounded-xl text-base font-semibold">
              Anonimizar
            </button>
          </div>
        )}
        {overlay}
        {consent}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-14 py-4 sm:py-8">
      <div className="space-y-8">
        <h1 className="text-center text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Usa la IA sin entregar datos personales</h1>

        {pasting ? (
          <div className="space-y-3">
            <Textarea autoFocus value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Pega aquí el texto…" className="min-h-56 font-serif" />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPasting(false)}>
                Cancelar
              </Button>
              <button
                type="button"
                disabled={!pasted.trim()}
                onClick={() => stage(pasted)}
                className="btn-cta h-10 rounded-lg px-5 text-sm font-medium disabled:pointer-events-none disabled:opacity-50"
              >
                Continuar
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              onClick={() => input.current?.click()}
              className={cn(
                'flex min-h-80 cursor-pointer flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed px-6 py-16 text-center backdrop-blur-xl sm:min-h-96 transition-colors duration-150 ease-out',
                dragging ? 'border-primary bg-primary/10' : 'border-primary/25 bg-primary/5 hover:border-primary/50',
              )}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  input.current?.click()
                }}
                className="btn-cta h-14 rounded-xl px-9 text-lg font-semibold"
              >
                Elegir documento
              </button>
              <div className="space-y-1">
                <p className="text-muted-foreground">Word, Excel, PDF, CSV o TXT</p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setPasting(true)
                  }}
                  className={textLink}
                >
                  o pegar texto
                </button>
                <p className="text-sm text-muted-foreground/80">Tu documento no sale de tu navegador · Gratis · Sin cuenta</p>
              </div>
              <input
                ref={input}
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) stage(f)
                  e.target.value = ''
                }}
              />
            </div>
            <div className="space-y-4 pt-2">
              <p className="flex items-center justify-center gap-1.5 font-semibold">
                <ArrowDownIcon className="size-4" /> Prueba con un ejemplo
              </p>
              <div className="flex justify-center gap-3 sm:gap-4">
                {EXAMPLES.map((ex) => {
                  const sheet = ex.file.endsWith('.xlsx')
                  const Icon = sheet ? FileSpreadsheetIcon : FileTextIcon
                  return (
                    <button
                      key={ex.file}
                      type="button"
                      disabled={loadingExample !== null}
                      onClick={() => void openExample(ex)}
                      className="group flex w-24 flex-col items-center gap-2 disabled:opacity-60 sm:w-28"
                    >
                      <span
                        className={cn(
                          'flex aspect-square w-full items-center justify-center rounded-xl border bg-card transition-[border-color,scale] duration-150 ease-out group-hover:border-primary/40 group-active:scale-[0.97]',
                          loadingExample === ex.file && 'animate-pulse',
                        )}
                      >
                        <Icon strokeWidth={1.5} className={cn('size-10 sm:size-12', sheet ? 'text-emerald-600' : 'text-blue-600')} />
                      </span>
                      <span className="text-sm text-muted-foreground transition-colors group-hover:text-foreground">{ex.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      <h2 className="text-center text-2xl font-semibold tracking-tight">¿Cómo funciona?</h2>
      <video
        src="/video.mp4"
        poster="/video-poster.jpg"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-label="Ejemplo: los datos personales se cambian por etiquetas y después se restauran"
        className="aspect-[67/36] w-full rounded-3xl"
      />

      <section className="relative left-1/2 w-screen -translate-x-1/2 bg-brand-accent px-4 py-20 text-center text-neutral-950 sm:py-28">
        <h2 className="mx-auto max-w-4xl text-4xl font-bold leading-[1.15] tracking-tight text-balance sm:text-6xl">
          Anonimiza documentos en segundos sin salir de{' '}
          <span className="inline-block rounded-full bg-neutral-950 px-4 pb-1 text-brand-accent sm:px-5">tu navegador</span>
        </h2>
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="mt-8 inline-flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline"
        >
          <ArrowUpIcon className="size-4" /> Elige un documento arriba para empezar gratis
        </button>
      </section>

      <UseCases />

      <section aria-label="Privacidad" className="space-y-6">
        <div className="grid gap-6 border-t pt-8 sm:grid-cols-3 sm:gap-10">
          <p className="text-2xl font-semibold tracking-tight">
            0 <span className="text-muted-foreground">archivos subidos</span>
          </p>
          <p className="text-2xl font-semibold tracking-tight">Sin cuenta</p>
          <p className="text-2xl font-semibold tracking-tight">
            Gratis <span className="text-muted-foreground">y de código abierto</span>
          </p>
        </div>
        <p className="text-muted-foreground">
          Compruébalo: desconecta internet y sigue funcionando.
          {CONFIG.repoUrl && (
            <>
              {' '}
              <a href={CONFIG.repoUrl} target="_blank" rel="noreferrer" className={textLink}>
                Ver el código
              </a>
            </>
          )}
        </p>
      </section>
      {overlay}
      {consent}
    </div>
  )
}
