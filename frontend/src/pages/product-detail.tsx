import { ArrowLeft, ArrowRight, Check, Package, ShieldCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import { ProductArtwork } from '@/components/product-artwork'
import { ProductCard } from '@/components/product-card'
import { RatingStars } from '@/components/rating-stars'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useProduct, useProducts } from '@/hooks/use-catalog'
import { formatPrice } from '@/lib/api'

export function ProductDetailPage() {
  const { slug = '' } = useParams()
  const product = useProduct(slug)
  const related = useProducts(
    { category: product.data?.categorySlug ?? '', pageSize: 5 },
    Boolean(product.data),
  )

  if (product.isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="h-4 w-64" />
        <div className="mt-8 grid gap-10 lg:grid-cols-2">
          <Skeleton className="aspect-square rounded-3xl" />
          <div className="space-y-4">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-12 w-3/4" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-32 w-full" />
          </div>
        </div>
      </div>
    )
  }

  if (product.isError || !product.data) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Package className="size-7" />
        </span>
        <h1 className="mt-5 font-heading text-3xl font-semibold">Product not found</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {product.error instanceof Error
            ? product.error.message
            : 'That product is no longer part of the catalog.'}
        </p>
        <Button asChild className="mt-6">
          <Link to="/products">Back to the catalog</Link>
        </Button>
      </div>
    )
  }

  const item = product.data
  const relatedProducts = related.data?.products
    .filter((candidate) => candidate.slug !== item.slug)
    .slice(0, 4)

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <nav className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-foreground">
          Home
        </Link>
        <span>/</span>
        <Link to="/products" className="hover:text-foreground">
          Products
        </Link>
        <span>/</span>
        <Link
          to={`/products?category=${item.categorySlug}`}
          className="hover:text-foreground"
        >
          {item.category}
        </Link>
        <span>/</span>
        <span className="text-foreground">{item.name}</span>
      </nav>

      <div className="mt-7 grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <ProductArtwork
            product={item}
            className="aspect-square w-full rounded-3xl border shadow-[0_30px_80px_-55px_rgba(55,30,12,0.65)]"
          />
          <div className="mt-4 grid grid-cols-3 gap-3 text-center text-[11px] text-muted-foreground">
            <div className="rounded-xl border bg-muted/25 px-3 py-3">
              <Package className="mx-auto mb-1.5 size-4 text-primary" />
              {item.stock > 0 ? `${item.stock} in stock` : 'Out of stock'}
            </div>
            <div className="rounded-xl border bg-muted/25 px-3 py-3">
              <ShieldCheck className="mx-auto mb-1.5 size-4 text-primary" />
              Catalog verified
            </div>
            <div className="rounded-xl border bg-muted/25 px-3 py-3">
              <Check className="mx-auto mb-1.5 size-4 text-primary" />
              {item.reviewCount} reviews
            </div>
          </div>
        </div>

        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="secondary">{item.category}</Badge>
            {item.badge && <Badge>{item.badge}</Badge>}
          </div>
          <h1 className="mt-4 font-heading text-4xl leading-tight font-semibold tracking-[-0.035em] sm:text-5xl">
            {item.name}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <RatingStars rating={item.rating} reviewCount={item.reviewCount} />
            <span className="h-1 w-1 rounded-full bg-border" />
            <span className="text-sm text-muted-foreground">
              {item.stock > 0 ? 'Available to browse' : 'Currently unavailable'}
            </span>
          </div>

          <p className="mt-7 font-heading text-3xl font-medium tracking-tight">
            {formatPrice(item.priceCents, item.currency)}
            <span className="ml-2 align-middle text-xs font-normal tracking-normal text-muted-foreground">
              {item.currency}
            </span>
          </p>

          <p className="mt-6 text-base leading-relaxed text-muted-foreground">{item.description}</p>

          <Separator className="my-8" />

          <h2 className="font-heading text-sm font-medium tracking-[0.12em] uppercase">
            Product details
          </h2>
          <ul className="mt-4 space-y-3">
            {item.features.map((feature) => (
              <li key={feature} className="flex items-start gap-3 text-sm leading-relaxed">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Check className="size-3" />
                </span>
                {feature}
              </li>
            ))}
          </ul>

          <div className="mt-8 grid gap-4 rounded-2xl border bg-muted/25 p-5 sm:grid-cols-2">
            <div>
              <p className="text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                Collection
              </p>
              <Link
                to={`/products?category=${item.categorySlug}`}
                className="mt-1 inline-flex items-center gap-1 font-medium hover:text-primary"
              >
                {item.category} <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div>
              <p className="text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                Catalog reference
              </p>
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                ACME-{String(item.id).padStart(4, '0')}
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-11 rounded-full px-6">
              <Link to="/products">
                <ArrowLeft /> Back to all products
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-11 rounded-full px-6">
              <Link to={`/products?category=${item.categorySlug}`}>
                Browse {item.category}
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {relatedProducts && relatedProducts.length > 0 && (
        <section className="mt-20 border-t pt-12">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">
                More from this collection
              </p>
              <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight">
                You may also like
              </h2>
            </div>
            <Button asChild variant="link" className="w-fit px-0">
              <Link to={`/products?category=${item.categorySlug}`}>
                View all {item.category} <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((relatedProduct) => (
              <ProductCard key={relatedProduct.id} product={relatedProduct} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
