import { Link } from 'react-router-dom'
import { ArrowUpRight, ShoppingBag, Star } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ProductImage } from '@/components/product-image'
import { formatPrice, type Product } from '@/lib/catalog'
import { useCart } from '@/lib/cart-context'

export function ProductCard({ product }: { product: Product }) {
  const { add } = useCart()
  const inStock = product.stock === null || product.stock > 0

  return (
    <Card className="group flex h-full flex-col gap-0 overflow-hidden border-0 bg-white py-0 ring-1 ring-stone-200/80 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-stone-900/10 hover:ring-orange-200">
      <Link
        to={`/products/${encodeURIComponent(product.id)}`}
        className="relative block aspect-[4/3] overflow-hidden bg-stone-100 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-orange-500/40"
        aria-label={`View ${product.name}`}
      >
        <ProductImage
          product={product}
          className="transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-4">
          <Badge className="border-0 bg-white/90 text-stone-700 shadow-sm backdrop-blur">
            {product.category}
          </Badge>
          <span className="grid size-8 place-items-center rounded-full bg-white/90 text-stone-700 opacity-0 shadow-sm backdrop-blur transition-opacity group-hover:opacity-100">
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </span>
        </div>
      </Link>

      <CardContent className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <Link
            to={`/products/${encodeURIComponent(product.id)}`}
            className="text-base font-semibold tracking-tight text-stone-950 transition-colors hover:text-orange-700 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-orange-500/30"
          >
            <h3>{product.name}</h3>
          </Link>
          {product.rating !== null && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-700">
              <Star className="size-3 fill-current" aria-hidden="true" />
              {product.rating.toFixed(1)}
            </span>
          )}
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-stone-500">
          {product.description}
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-stone-100 pt-4">
          <div>
            <span className="block text-lg font-semibold tracking-tight text-stone-950">
              {formatPrice(product.price, product.currency)}
            </span>
            <span
              className={
                inStock
                  ? 'mt-1 block text-xs font-medium text-emerald-700'
                  : 'mt-1 block text-xs font-medium text-stone-500'
              }
            >
              {inStock ? 'In stock' : 'Currently unavailable'}
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            className="rounded-full"
            disabled={!inStock}
            onClick={() => add(product)}
          >
            <ShoppingBag className="size-3.5" aria-hidden="true" />
            Add
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
