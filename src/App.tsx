import { useState } from 'react'
import { LockKeyholeIcon } from 'lucide-react'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AnonymizeView } from '@/components/anonymize/AnonymizeView'
import { RestoreView } from '@/components/restore/RestoreView'
import { HistoryView } from '@/components/history/HistoryView'
import { SettingsView } from '@/components/settings/SettingsView'
import { CONFIG } from '@/config'

type Tab = 'anonimizar' | 'restaurar' | 'historial' | 'ajustes'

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
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="flex min-h-svh flex-col gap-0 bg-muted/40">
        <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5 sm:px-6">
            <Logo />
            <TabsList className="order-3 w-full sm:order-none sm:w-auto">
              <TabsTrigger value="anonimizar">Anonimizar</TabsTrigger>
              <TabsTrigger value="restaurar">Restaurar</TabsTrigger>
              <TabsTrigger value="historial">Historial</TabsTrigger>
              <TabsTrigger value="ajustes">Ajustes</TabsTrigger>
            </TabsList>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Ningún documento se envía a ningún servidor">
              <LockKeyholeIcon className="size-3.5" /> Todo ocurre en tu navegador
            </p>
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
      </Tabs>
      <Toaster position="bottom-right" />
    </TooltipProvider>
  )
}
