import { ArrowRight, Compass, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'

import { ProductArtwork } from '@/components/product-artwork'
import { ProductCard } from '@/components/product-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useCategories, useProducts } from '@/hooks/use-catalog'
import { formatPrice } from '@/lib/api'

const collectionIcons = {
  'everyday-goods': Compass,
  'vehicles-gadgets': Sparkles,
  'explosives-weapons': ShieldCheck,
}

export function HomePage() {
  const categories = useCategories()
  const featured = useProducts({ sort: 'featured', pageSize: 4 })
  const heroProduct = featured.data?.products[0]

  return (
    <div className="overflow-hidden">
      <section className="relative">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:pt-20 lg:pb-28">
          <div className="relative z-10">
            <Badge variant="outline" className="mb-6 border-primary/25 bg-primary/5 text-primary">
              <span className="mr-1 size-1.5 rounded-full bg-primary" />
              Product Catalog · 3 collections
            </Badge>
            <h1 className="max-w-2xl font-heading text-5xl leading-[0.98] font-semibold tracking-[-0.04em] text-balance sm:text-6xl lg:text-7xl">
              Good things,
              <br />
              <span className="text-primary">clearly chosen.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Browse a considered catalog of everyday goods, useful technology, and specialist
              field equipment. Clear details, honest pricing, and no visual noise.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="h-11 rounded-full px-6">
                <Link to="/products">
                  Browse the catalog
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-11 rounded-full px-6">
                <Link to="/products?sort=rating-desc">See highest rated</Link>
              </Button>
            </div>
            <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-border/70 pt-6">
              <div>
                <dt className="text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                  Products
                </dt>
                <dd className="mt-1 font-heading text-2xl font-medium">{featured.data?.total ?? 18}</dd>
              </div>
              <div>
                <dt className="text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                  Collections
                </dt>
                <dd className="mt-1 font-heading text-2xl font-medium">{categories.data?.length ?? 3}</dd>
              </div>
              <div>
                <dt className="text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                  Catalog
                </dt>
                <dd className="mt-1 font-heading text-2xl font-medium">Open</dd>
              </div>
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-lg lg:mr-0">
            <div className="absolute top-8 -right-16 size-72 rounded-full bg-primary/12 blur-3xl" />
            <div className="absolute -bottom-10 -left-10 size-56 rounded-full bg-orange-200/40 blur-3xl" />
            {heroProduct ? (
              <Link
                to={`/products/${heroProduct.slug}`}
                className="group relative block rotate-[1.5deg] transition duration-500 hover:rotate-0"
              >
                <Card className="gap-0 overflow-hidden p-0 shadow-[0_40px_90px_-45px_rgba(55,30,12,0.7)]">
                  <ProductArtwork product={heroProduct} className="aspect-[5/4] w-full" />
                  <div className="flex items-end justify-between gap-4 p-6">
                    <div>
                      <p className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
                        Featured
                      </p>
                      <h2 className="mt-1 font-heading text-2xl font-medium tracking-tight">
                        {heroProduct.name}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {formatPrice(heroProduct.priceCents, heroProduct.currency)} ·{' '}
                        {heroProduct.category}
                      </p>
                    </div>
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition group-hover:bg-primary">
                      <ArrowRight className="size-5" />
                    </span>
                  </div>
                </Card>
              </Link>
            ) : (
              <Skeleton className="aspect-[5/4] w-full rounded-3xl" />
            )}

            <div className="absolute -bottom-8 -left-4 hidden w-52 -rotate-3 rounded-2xl border bg-background/95 p-4 shadow-xl backdrop-blur sm:block">
              <p className="text-[10px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                Browsing made simple
              </p>
              <p className="mt-2 text-sm leading-snug">
                Filter by collection, price, and rating without leaving the page.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">
              Collections
            </p>
            <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
              Three ways to browse
            </h2>
          </div>
          <Button asChild variant="link" className="w-fit px-0">
            <Link to="/products">
              View everything <ArrowRight />
            </Link>
          </Button>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {categories.isLoading
            ? Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className="h-56 rounded-2xl" />
              ))
            : categories.data?.map((category, index) => {
                const Icon = collectionIcons[category.slug as keyof typeof collectionIcons] ?? Compass
                return (
                  <Link
                    key={category.slug}
                    to={`/products?category=${category.slug}`}
                    className="group relative overflow-hidden rounded-2xl border bg-card p-6 transition hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl"
                  >
                    <div className="flex items-start justify-between">
                      <Icon className="size-8 text-primary" strokeWidth={1.4} />
                      <span className="font-mono text-xs text-muted-foreground">
                        0{index + 1}
                      </span>
                    </div>
                    <h3 className="mt-10 font-heading text-2xl font-medium tracking-tight">
                      {category.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {category.description}
                    </p>
                    <div className="mt-6 flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
                      <span>{category.count} products</span>
                      <ArrowRight className="size-4 transition group-hover:translate-x-1 group-hover:text-primary" />
                    </div>
                  </Link>
                )
              })}
        </div>
      </section>

      <section className="border-y border-border/70 bg-muted/25">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">
                Featured products
              </p>
              <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                Worth a closer look
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              A small selection from across the catalog, chosen for usefulness, finish, and clarity.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.isLoading
              ? Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} className="h-[420px] rounded-2xl" />
                ))
              : featured.data?.products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 rounded-3xl border bg-card p-8 sm:p-10 lg:grid-cols-[1fr_1.2fr] lg:p-12">
          <div>
            <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">
              The ACME approach
            </p>
            <h2 className="mt-3 font-heading text-3xl font-semibold tracking-tight">
              Less friction. More clarity.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              The catalog is built for browsing: consistent product details, a calm layout, and
              filters that help you find the right thing without a maze of options.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            {[
              {
                title: 'Clear details',
                body: 'Every product has a plain description, category, rating, and stock count.',
              },
              {
                title: 'Focused filtering',
                body: 'Search and narrow by collection or price, then sort the results your way.',
              },
              {
                title: 'Open by design',
                body: 'A REST product catalog keeps the browsing experience simple and portable.',
              },
            ].map((item) => (
              <div key={item.title}>
                <span className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Sparkles className="size-4" />
                </span>
                <h3 className="mt-4 font-medium">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
