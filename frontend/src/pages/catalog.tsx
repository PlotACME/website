import { ChevronLeft, ChevronRight, PackageSearch, SlidersHorizontal, X } from 'lucide-react'
import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

import { CatalogFilters, type FilterValues } from '@/components/catalog-filters'
import { ProductCard } from '@/components/product-card'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useCategories, useProducts } from '@/hooks/use-catalog'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import type { ProductFilters } from '@/lib/api'

const sortOptions = [
  { value: 'featured', label: 'Featured' },
  { value: 'rating-desc', label: 'Highest rated' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name-asc', label: 'Name: A to Z' },
]

function dollarsToCents(value: string) {
  const parsed = Number(value)
  if (!value.trim() || !Number.isFinite(parsed) || parsed < 0) return undefined
  return Math.round(parsed * 100)
}

function buildFilters(values: FilterValues): ProductFilters {
  const filters: ProductFilters = { pageSize: 12, page: Math.max(1, Number(values.page) || 1) }
  if (values.q.trim()) filters.q = values.q.trim()
  if (values.category) filters.category = values.category
  const minPrice = dollarsToCents(values.minPrice)
  const maxPrice = dollarsToCents(values.maxPrice)
  if (minPrice != null) filters.minPrice = minPrice
  if (maxPrice != null) filters.maxPrice = maxPrice
  if (values.sort) filters.sort = values.sort
  return filters
}

function PageNumbers({
  page,
  totalPages,
  onPage,
}: {
  page: number
  totalPages: number
  onPage: (page: number) => void
}) {
  const start = Math.max(1, Math.min(page - 2, totalPages - 4))
  const pages = Array.from(
    { length: Math.min(5, totalPages) },
    (_, index) => start + index,
  ).filter((value) => value >= 1 && value <= totalPages)

  return (
    <div className="flex items-center gap-1.5">
      <Button
        variant="outline"
        size="icon"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft />
      </Button>
      {pages.map((value) => (
        <Button
          key={value}
          variant={value === page ? 'default' : 'outline'}
          size="icon"
          onClick={() => onPage(value)}
          aria-label={`Page ${value}`}
          aria-current={value === page ? 'page' : undefined}
        >
          {value}
        </Button>
      ))}
      <Button
        variant="outline"
        size="icon"
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
        aria-label="Next page"
      >
        <ChevronRight />
      </Button>
    </div>
  )
}

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const categories = useCategories()

  const values: FilterValues = {
    q: searchParams.get('q') ?? '',
    category: searchParams.get('category') ?? '',
    minPrice: searchParams.get('minPrice') ?? '',
    maxPrice: searchParams.get('maxPrice') ?? '',
    sort: searchParams.get('sort') ?? 'featured',
    page: searchParams.get('page') ?? '1',
  }
  const debouncedQuery = useDebouncedValue(values.q)
  const filters = buildFilters({ ...values, q: debouncedQuery })
  const products = useProducts(filters)

  const updateFilters = useCallback(
    (patch: Partial<FilterValues>) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          Object.entries(patch).forEach(([key, value]) => {
            if (value === '' || value == null) next.delete(key)
            else next.set(key, String(value))
          })
          if (!('page' in patch)) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const resetFilters = useCallback(() => {
    setSearchParams(new URLSearchParams(), { replace: true })
  }, [setSearchParams])

  const selectedCategory = categories.data?.find(
    (category) => category.slug === values.category,
  )
  const page = filters.page ?? 1
  const totalPages = products.data?.totalPages ?? 0
  const firstResult = products.data && products.data.total > 0 ? (page - 1) * 12 + 1 : 0
  const lastResult = products.data ? Math.min(page * 12, products.data.total) : 0
  const hasActiveFilters = Boolean(
    values.q || values.category || values.minPrice || values.maxPrice || values.sort !== 'featured',
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">
          Product catalog
        </p>
        <h1 className="mt-3 font-heading text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">
          Browse products
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Search the full collection, narrow by category or price, and open any product for the full
          details.
        </p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <CatalogFilters
              categories={categories.data ?? []}
              values={values}
              onChange={updateFilters}
              onReset={resetFilters}
            />
          </div>
        </aside>

        <div>
          <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" size="sm" className="lg:hidden">
                    <SlidersHorizontal />
                    Filters
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[88vw] max-w-sm overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>Filter products</SheetTitle>
                  </SheetHeader>
                  <div className="px-4 pb-8">
                    <CatalogFilters
                      categories={categories.data ?? []}
                      values={values}
                      onChange={updateFilters}
                      onReset={resetFilters}
                    />
                  </div>
                </SheetContent>
              </Sheet>
              <p className="text-sm text-muted-foreground">
                {products.isLoading
                  ? 'Loading products…'
                  : products.data && products.data.total > 0
                    ? `Showing ${firstResult}–${lastResult} of ${products.data.total}`
                    : 'No products found'}
                {selectedCategory && (
                  <span className="hidden sm:inline"> in {selectedCategory.name}</span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden text-xs text-muted-foreground sm:inline">Sort by</span>
              <Select
                value={values.sort}
                onValueChange={(sort) =>
                  updateFilters({ sort: sort === 'featured' ? '' : sort })
                }
              >
                <SelectTrigger className="w-full min-w-44 sm:w-44">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  {sortOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {values.q && (
                <button
                  type="button"
                  onClick={() => updateFilters({ q: '' })}
                  className="inline-flex items-center gap-1 rounded-full border bg-muted/50 px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  “{values.q}” <X className="size-3" />
                </button>
              )}
              {selectedCategory && (
                <button
                  type="button"
                  onClick={() => updateFilters({ category: '' })}
                  className="inline-flex items-center gap-1 rounded-full border bg-muted/50 px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  {selectedCategory.name} <X className="size-3" />
                </button>
              )}
              {(values.minPrice || values.maxPrice) && (
                <button
                  type="button"
                  onClick={() => updateFilters({ minPrice: '', maxPrice: '' })}
                  className="inline-flex items-center gap-1 rounded-full border bg-muted/50 px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  ${values.minPrice || '0'} – ${values.maxPrice || 'any'} <X className="size-3" />
                </button>
              )}
              {values.sort !== 'featured' && (
                <button
                  type="button"
                  onClick={() => updateFilters({ sort: '' })}
                  className="inline-flex items-center gap-1 rounded-full border bg-muted/50 px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  {sortOptions.find((option) => option.value === values.sort)?.label ?? values.sort}{' '}
                  <X className="size-3" />
                </button>
              )}
            </div>
          )}

          {products.isLoading ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} className="h-[420px] rounded-2xl" />
              ))}
            </div>
          ) : products.isError ? (
            <div className="mt-10 rounded-2xl border border-dashed p-10 text-center">
              <h2 className="font-heading text-xl font-medium">The catalog could not be loaded.</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                {products.error instanceof Error ? products.error.message : 'Please try again.'}
              </p>
              <Button className="mt-5" onClick={() => products.refetch()}>
                Try again
              </Button>
            </div>
          ) : products.data && products.data.products.length > 0 ? (
            <>
              <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {products.data.products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t pt-6 sm:flex-row">
                  <p className="text-xs text-muted-foreground">
                    Page {page} of {totalPages}
                  </p>
                  <PageNumbers
                    page={page}
                    totalPages={totalPages}
                    onPage={(nextPage) => updateFilters({ page: String(nextPage) })}
                  />
                </div>
              )}
            </>
          ) : (
            <div className="mt-10 flex flex-col items-center rounded-2xl border border-dashed px-6 py-16 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <PackageSearch className="size-7" />
              </span>
              <h2 className="mt-5 font-heading text-xl font-medium">No products match those filters</h2>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                Try a broader search, a different collection, or a wider price range.
              </p>
              <Button className="mt-6" variant="outline" onClick={resetFilters}>
                Reset filters
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
