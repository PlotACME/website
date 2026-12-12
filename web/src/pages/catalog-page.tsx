import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, PackageOpen, Search, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ProductCard } from '@/components/product-card'
import { fetchCatalog } from '@/lib/api'
import {
  categoriesFor,
  filterProducts,
  SORT_OPTIONS,
  type CatalogResponse,
  type SortOption,
} from '@/lib/catalog'
import { cn } from 'cn'

const ALL_CATEGORIES = 'All products'

export function CatalogPage() {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(ALL_CATEGORIES)
  const [sort, setSort] = useState<SortOption>('featured')

  useEffect(() => {
    const controller = new AbortController()

    fetchCatalog(controller.signal)
      .then((data) => {
        setCatalog(data)
        setIsLoading(false)
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        setError(requestError instanceof Error ? requestError.message : 'Could not load the catalog.')
        setIsLoading(false)
      })

    return () => controller.abort()
  }, [reloadKey])

  const categories = useMemo(
    () => (catalog ? categoriesFor(catalog.products) : []),
    [catalog],
  )

  const products = useMemo(
    () =>
      filterProducts(catalog?.products ?? [], {
        query,
        category,
        sort,
      }),
    [catalog, query, category, sort],
  )

  const isFiltered = query.trim().length > 0 || category !== ALL_CATEGORIES

  function clearFilters() {
    setQuery('')
    setCategory(ALL_CATEGORIES)
    setSort('featured')
  }

  function retryCatalog() {
    setIsLoading(true)
    setError(null)
    setReloadKey((key) => key + 1)
  }

  return (
    <main>
      <section className="relative overflow-hidden border-b border-stone-200 bg-[radial-gradient(circle_at_80%_0%,rgba(249,115,22,0.13),transparent_34%),linear-gradient(180deg,#fff_0%,#fafaf9_100%)]">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:px-8">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-orange-700 uppercase">
              <span className="size-2 rounded-full bg-primary" />
              The ACME Product Catalog
            </p>
            <h1 className="mt-5 max-w-3xl text-4xl font-semibold tracking-[-0.04em] text-balance text-stone-950 sm:text-5xl lg:text-6xl">
              Everyday essentials. <span className="text-primary">Uncommon finds.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-stone-600 sm:text-lg">
              Browse a considered collection of goods, gadgets, and outdoor essentials. Search,
              filter, and find exactly what you need.
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200/80 bg-white/80 p-5 shadow-sm shadow-stone-900/5 backdrop-blur">
            <label htmlFor="catalog-search" className="text-sm font-semibold text-stone-950">
              Search the catalog
            </label>
            <div className="relative mt-3">
              <Search
                className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <Input
                id="catalog-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Try “mug”, “gadget”, or “outdoor”"
                className="h-12 rounded-xl border-stone-200 bg-white pr-11 pl-11 text-base shadow-sm placeholder:text-stone-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-3 grid size-7 -translate-y-1/2 place-items-center rounded-full text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
                  aria-label="Clear search"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <p className="mt-3 text-xs leading-5 text-stone-500">
              Browse by category or search by product name and description.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 border-b border-stone-200 pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2" aria-label="Filter by category">
            {[ALL_CATEGORIES, ...categories].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={cn(
                  'rounded-full border px-4 py-2 text-sm font-medium transition-all',
                  category === item
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-orange-500/20'
                    : 'border-stone-200 bg-white text-stone-600 hover:border-orange-200 hover:text-orange-700',
                )}
                aria-pressed={category === item}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <SlidersHorizontal className="size-4 text-stone-400" aria-hidden="true" />
            <Select value={sort} onValueChange={(value) => setSort(value as SortOption)}>
              <SelectTrigger className="h-10 min-w-48 rounded-xl border-stone-200 bg-white px-3 text-sm">
                <SelectValue placeholder="Sort products" />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-stone-500" aria-live="polite">
            {isLoading
              ? 'Loading the catalog…'
              : `${products.length} ${products.length === 1 ? 'product' : 'products'}${
                  isFiltered ? ' found' : ''
                }`}
          </p>
          {isFiltered && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="text-stone-600">
              <X className="size-3.5" aria-hidden="true" />
              Clear filters
            </Button>
          )}
        </div>

        {error ? (
          <div className="mt-10 rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
            <PackageOpen className="mx-auto size-10 text-red-400" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-semibold text-stone-950">
              The catalog is taking a moment
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-600">{error}</p>
            <Button className="mt-5" onClick={retryCatalog}>
              Try again
            </Button>
          </div>
        ) : isLoading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
                <Skeleton className="aspect-[4/3] rounded-none" />
                <div className="space-y-3 p-5">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-4/5" />
                  <div className="flex justify-between pt-3">
                    <Skeleton className="h-6 w-20" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
            <PackageOpen className="mx-auto size-10 text-stone-300" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-semibold text-stone-950">No products found</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
              Try a different search term or browse another category.
            </p>
            <Button variant="outline" className="mt-5" onClick={clearFilters}>
              Reset the catalog
            </Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {!isLoading && !error && catalog?.source === 'sample' && (
          <aside className="mt-10 flex flex-col gap-2 rounded-2xl border border-orange-200 bg-orange-50/70 p-5 text-sm text-stone-700 sm:flex-row sm:items-center sm:justify-between">
            <p>
              Previewing the sample catalog. Set <code className="font-mono text-xs">PRODUCTS_API_URL</code>{' '}
              to connect the live ACME Products API.
            </p>
            <span className="flex items-center gap-2 font-medium text-orange-800">
              Product Catalog <ArrowRight className="size-4" aria-hidden="true" />
            </span>
          </aside>
        )}
      </section>
    </main>
  )
}
