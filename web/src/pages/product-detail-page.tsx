import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, PackageOpen, ShoppingBag, Star } from 'lucide-react'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { ProductCard } from '@/components/product-card'
import { ProductImage } from '@/components/product-image'
import { fetchCatalog, fetchProduct } from '@/lib/api'
import { formatPrice, type Product } from '@/lib/catalog'
import { useCart } from '@/lib/cart-context'

type ProductLoadResult =
  | { id: string; product: Product; catalog: Product[] }
  | { id: string; error: string }

const EMPTY_PRODUCTS: Product[] = []

export function ProductDetailPage() {
  const { id = '' } = useParams()
  const { add } = useCart()
  const [result, setResult] = useState<ProductLoadResult | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    const controller = new AbortController()

    Promise.all([fetchProduct(id, controller.signal), fetchCatalog(controller.signal)])
      .then(([nextProduct, nextCatalog]) => {
        if (controller.signal.aborted) return
        setResult({ id, product: nextProduct, catalog: nextCatalog.products })
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        if (controller.signal.aborted) return
        setResult({
          id,
          error:
            requestError instanceof Error
              ? requestError.message
              : 'Could not load this product.',
        })
      })

    return () => controller.abort()
  }, [id, reloadKey])

  useEffect(() => {
    if (!added) return
    const timeout = window.setTimeout(() => setAdded(false), 1800)
    return () => window.clearTimeout(timeout)
  }, [added])

  const currentResult = result?.id === id ? result : null
  const product = currentResult && 'product' in currentResult ? currentResult.product : null
  const catalog = currentResult && 'catalog' in currentResult ? currentResult.catalog : EMPTY_PRODUCTS
  const error = currentResult && 'error' in currentResult ? currentResult.error : null
  const isLoading = currentResult === null

  const relatedProducts = useMemo(() => {
    if (!product) return []
    return catalog
      .filter((item) => item.id !== product.id && item.category === product.category)
      .slice(0, 3)
  }, [catalog, product])

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="h-4 w-64" />
        <div className="mt-8 grid gap-10 lg:grid-cols-2">
          <Skeleton className="aspect-[4/3] rounded-3xl" />
          <div className="space-y-4">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-12 w-4/5" />
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-11 w-44" />
          </div>
        </div>
      </main>
    )
  }

  if (error || !product) {
    return (
      <main className="mx-auto flex min-h-[55vh] w-full max-w-3xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
        <PackageOpen className="size-12 text-stone-300" aria-hidden="true" />
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-stone-950">
          Product not found
        </h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-stone-500">
          {error ?? 'This product may have moved or is no longer part of the catalog.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link to="/">Browse all products</Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setResult(null)
              setReloadKey((key) => key + 1)
            }}
          >
            Try again
          </Button>
        </div>
      </main>
    )
  }

  const inStock = product.stock === null || product.stock > 0

  return (
    <main>
      <div className="border-b border-stone-200 bg-white">
        <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to="/">Products</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to="/">{product.category}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{product.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </div>

      <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 transition-colors hover:text-orange-700"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to the catalog
        </Link>

        <div className="mt-7 grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
          <div className="overflow-hidden rounded-3xl border border-stone-200 bg-stone-100 shadow-sm">
            <div className="aspect-[4/3]">
              <ProductImage product={product} priority />
            </div>
          </div>

          <div className="flex flex-col justify-center">
            <div className="flex flex-wrap items-center gap-3">
              <Badge className="border-0 bg-orange-50 px-3 py-1 text-orange-800">
                {product.category}
              </Badge>
              {product.rating !== null && (
                <span className="flex items-center gap-1.5 text-sm font-medium text-stone-600">
                  <Star className="size-4 fill-primary text-primary" aria-hidden="true" />
                  {product.rating.toFixed(1)} rating
                </span>
              )}
            </div>

            <h1 className="mt-5 text-4xl font-semibold tracking-[-0.04em] text-balance text-stone-950 sm:text-5xl">
              {product.name}
            </h1>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-primary">
              {formatPrice(product.price, product.currency)}
            </p>
            <p className="mt-6 max-w-xl text-base leading-7 text-stone-600">
              {product.description}
            </p>

            <Separator className="my-7" />

            <dl className="grid max-w-xl grid-cols-2 gap-5 text-sm">
              <div>
                <dt className="font-medium text-stone-500">Product ID</dt>
                <dd className="mt-1 font-mono text-xs text-stone-800">{product.id}</dd>
              </div>
              <div>
                <dt className="font-medium text-stone-500">Availability</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-medium text-stone-800">
                  <CheckCircle2
                    className={inStock ? 'size-4 text-emerald-600' : 'size-4 text-stone-400'}
                    aria-hidden="true"
                  />
                  {inStock
                    ? product.stock === null
                      ? 'In stock'
                      : `${product.stock} in stock`
                    : 'Currently unavailable'}
                </dd>
              </div>
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                type="button"
                size="lg"
                className="h-11 rounded-xl px-6"
                disabled={!inStock}
                onClick={() => {
                  add(product)
                  setAdded(true)
                }}
              >
                {added ? (
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                ) : (
                  <ShoppingBag className="size-4" aria-hidden="true" />
                )}
                {added ? 'Added to bag' : 'Add to bag'}
              </Button>
              <Button asChild variant="outline" size="lg" className="h-11 rounded-xl px-6">
                <Link to="/checkout">Go to checkout</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs leading-5 text-stone-500">
              Product details are served from the ACME Product Catalog.
            </p>
          </div>
        </div>
      </section>

      {relatedProducts.length > 0 && (
        <section className="mx-auto w-full max-w-7xl border-t border-stone-200 px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.2em] text-orange-700 uppercase">
                Keep browsing
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-stone-950">
                More from {product.category}
              </h2>
            </div>
            <Link
              to="/"
              className="hidden text-sm font-medium text-stone-500 transition-colors hover:text-orange-700 sm:block"
            >
              View all
            </Link>
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedProducts.map((relatedProduct) => (
              <ProductCard key={relatedProduct.id} product={relatedProduct} />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
