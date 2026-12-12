import { Search } from 'lucide-react'

import { Input } from '@/components/ui/input'

type SearchFieldProps = {
  value: string
  onSearch: (value: string) => void
  placeholder?: string
}

export function SearchField({ value, onSearch, placeholder = 'Search products' }: SearchFieldProps) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(event) => onSearch(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 bg-background pl-9"
      />
    </div>
  )
}
