import { useState } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AnonymizeView } from '@/components/anonymize/AnonymizeView'
import { RestoreView } from '@/components/restore/RestoreView'
import { HistoryView } from '@/components/history/HistoryView'
import { SettingsView } from '@/components/settings/SettingsView'
import { CONFIG } from '@/config'
import { CLINIC_THEME } from '@/lib/embed'
import { cn } from '@/lib/utils'

type Tab = 'anonimizar' | 'restaurar' | 'historial' | 'ajustes'

const NAV: [Tab, string][] = [
  ['restaurar', 'Restaurar'],
  ['historial', 'Historial'],
  ['ajustes', 'Ajustes'],
]

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="8" className="fill-primary" />
        <path d="M11 8H8v16h3M21 8h3v16h-3" fill="none" className="stroke-primary-foreground" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="12.5" y="14" width="7" height="4" rx="2" className="fill-brand-accent" />
      </svg>
      <span className="text-lg font-semibold tracking-tight">Anonymo</span>
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState<Tab>('anonimizar')
  const { author, repoUrl } = CONFIG

  return (
    <TooltipProvider>
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className={cn('flex min-h-svh flex-col gap-0', CLINIC_THEME ? 'bg-background' : 'bg-muted/40 bg-[url(/backgrounds/waves-light.svg)] bg-cover bg-fixed bg-center bg-no-repeat')}>
        <header className={cn('sticky z-30 w-full', CLINIC_THEME ? 'top-0 border-b bg-background' : 'top-3 mx-auto mt-3 max-w-5xl px-3 sm:px-6')}>
          <div
            className={cn(
              'flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5',
              CLINIC_THEME
                ? 'mx-auto max-w-7xl px-4 py-2 sm:px-6'
                : 'rounded-3xl border bg-background/80 p-2 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_30px_-14px_rgb(0_0_0/0.22)] backdrop-blur-md sm:rounded-full sm:pl-5',
            )}
          >
            {!CLINIC_THEME && (
              <div className="pl-2 sm:pl-0">
                <Logo />
              </div>
            )}
            <TabsList variant="line" className={cn(CLINIC_THEME ? 'sm:-ml-3.5' : 'order-3 border-t pt-1.5 sm:order-none sm:border-t-0', 'grid h-auto w-full grid-cols-3 gap-1 sm:flex sm:h-8 sm:w-auto sm:gap-2 sm:pt-[3px]')}>
              {NAV.map(([value, label]) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="h-9 w-full flex-none rounded-full px-3.5 text-[0.9rem] font-medium text-foreground/80 after:hidden hover:bg-muted hover:text-foreground data-active:font-semibold data-active:text-primary sm:w-auto"
                >
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTab('anonimizar')}
                className="btn-cta h-9 rounded-full px-4 text-sm font-semibold"
              >
                Anonimizar
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
          <TabsContent value="anonimizar">
            <AnonymizeView />
          </TabsContent>
          <TabsContent value="restaurar">
            <RestoreView onGoHistory={() => setTab('historial')} />
          </TabsContent>
          <TabsContent value="historial">
            <HistoryView />
          </TabsContent>
          <TabsContent value="ajustes">
            <SettingsView />
          </TabsContent>
        </main>

        {!CLINIC_THEME && (
        <footer className="border-t bg-background">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-muted-foreground sm:px-6">
            <p>
              Anonymo es gratuito y de código abierto (MIT).{' '}
              {repoUrl && (
                <a href={repoUrl} className="underline underline-offset-2 hover:text-foreground" target="_blank" rel="noreferrer">
                  Código fuente
                </a>
              )}
            </p>
            {author.name && (
              <p>
                Hecho por{' '}
                {author.url ? (
                  <a href={author.url} className="font-medium text-foreground underline underline-offset-2" target="_blank" rel="noreferrer">
                    {author.name}
                  </a>
                ) : (
                  <span className="font-medium text-foreground">{author.name}</span>
                )}
                {author.cta && <> · {author.cta}</>}
              </p>
            )}
          </div>
        </footer>
        )}
      </Tabs>
      <Toaster position="bottom-right" />
    </TooltipProvider>
  )
}
