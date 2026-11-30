import { useRef, useState, type ReactNode } from 'react'
import { UploadIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ACCEPT } from '@/formats'

interface Props {
  onFile: (file: File) => void
  title: string
  hint?: ReactNode
  disabled?: boolean
  compact?: boolean
}

export function Dropzone({ onFile, title, hint, disabled, compact }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  return (
    <div
      role="button"
      tabIndex={0}
      aria-disabled={disabled}
      onClick={() => !disabled && input.current?.click()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !disabled && input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled) setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const f = e.dataTransfer.files?.[0]
        if (f && !disabled) onFile(f)
      }}
      className={cn(
        'group flex w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed bg-card text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40',
        compact ? 'px-4 py-6' : 'px-6 py-12',
        over ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/40',
        disabled && 'pointer-events-none opacity-60',
      )}
    >
      <div
        className={cn(
          'flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors duration-150 ease-out',
          over ? 'text-primary' : 'group-hover:text-foreground',
        )}
      >
        <UploadIcon className="size-5" />
      </div>
      <div className="space-y-1">
        <p className="text-base font-medium">{title}</p>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      <Button type="button" variant="outline" size="sm" tabIndex={-1} className="pointer-events-none">
        Elegir archivo
      </Button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}
