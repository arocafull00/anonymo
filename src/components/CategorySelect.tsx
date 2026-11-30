import type { Category } from '@/core/types'
import { ALL_CATEGORIES, CATEGORIES } from '@/core/categories'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export function CategorySelect({
  value,
  onChange,
  className,
  size = 'default',
}: {
  value: Category
  onChange: (c: Category) => void
  className?: string
  size?: 'sm' | 'default'
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Category)}>
      <SelectTrigger className={className} size={size} aria-label="Tipo de dato">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ALL_CATEGORIES.map((c) => (
          <SelectItem key={c} value={c}>
            {CATEGORIES[c].label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
