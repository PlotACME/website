import { useCallback, useState } from 'react'

import { cn } from 'cn'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { SearchField } from '@/components/search-field'
import type { Category } from '@/lib/api'

export type FilterValues = {
  q: string
  category: string
  minPrice: string
  maxPrice: string
  sort: string
  page: string
}

type CatalogFiltersProps = {
  categories: Category[]
  values: FilterValues
  onChange: (patch: Partial<FilterValues>) => void
  onReset: () => void
}

function PriceFields({
  minPrice,
  maxPrice,
  onApply,
}: {
  minPrice: string
  maxPrice: string
  onApply: (minPrice: string, maxPrice: string) => void
}) {
  const [min, setMin] = useState(minPrice)
  const [max, setMax] = useState(maxPrice)

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault()
        onApply(min, max)
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1.5 text-xs text-muted-foreground">
          Min
          <Input
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={min}
            onChange={(event) => setMin(event.target.value)}
            placeholder="0"
            className="h-9 bg-background"
          />
        </label>
        <label className="space-y-1.5 text-xs text-muted-foreground">
          Max
          <Input
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={max}
            onChange={(event) => setMax(event.target.value)}
            placeholder="500"
            className="h-9 bg-background"
          />
        </label>
      </div>
      <Button type="submit" variant="outline" size="sm" className="w-full">
        Apply price range
      </Button>
    </form>
  )
}

export function CatalogFilters({ categories, values, onChange, onReset }: CatalogFiltersProps) {
  const hasFilters = Boolean(
    values.q || values.category || values.minPrice || values.maxPrice || values.sort !== 'featured',
  )
  const handleSearch = useCallback((q: string) => onChange({ q }), [onChange])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-sm font-medium tracking-[0.12em] uppercase">Filters</h2>
        {hasFilters && (
          <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={onReset}>
            Clear all
          </Button>
        )}
      </div>

      <SearchField value={values.q} onSearch={handleSearch} />

      <Separator />

      <fieldset className="space-y-3">
        <legend className="mb-3 text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
          Collection
        </legend>
        <button
          type="button"
          onClick={() => onChange({ category: '' })}
          className={cn(
            'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition',
            values.category === ''
              ? 'bg-foreground text-background'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          <span>All products</span>
          <span className="text-xs opacity-70">
            {categories.reduce((total, category) => total + category.count, 0)}
          </span>
        </button>
        {categories.map((category) => (
          <button
            key={category.slug}
            type="button"
            onClick={() => onChange({ category: category.slug })}
            className={cn(
              'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition',
              values.category === category.slug
                ? 'bg-foreground text-background'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <span>{category.name}</span>
            <span className="text-xs opacity-70">{category.count}</span>
          </button>
        ))}
      </fieldset>

      <Separator />

      <div className="space-y-3">
        <h3 className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
          Price (USD)
        </h3>
        <PriceFields
          key={`${values.minPrice}:${values.maxPrice}`}
          minPrice={values.minPrice}
          maxPrice={values.maxPrice}
          onApply={(minPrice, maxPrice) => onChange({ minPrice, maxPrice })}
        />
      </div>

      <Separator />

      <p className="text-xs leading-relaxed text-muted-foreground">
        Every item is part of the ACME Product Catalog. Use search, collection, and price to narrow
        the list.
      </p>
    </div>
  )
}
