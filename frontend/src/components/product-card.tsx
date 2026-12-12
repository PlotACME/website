import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Card } from '@/components/ui/card'
import { ProductArtwork } from '@/components/product-artwork'
import { RatingStars } from '@/components/rating-stars'
import { formatPrice, type Product } from '@/lib/api'

type ProductCardProps = {
  product: Product
}

export function ProductCard({ product }: ProductCardProps) {
  return (
    <Link to={`/products/${product.slug}`} className="group flex h-full flex-col">
      <Card className="h-full gap-0 overflow-hidden p-0 transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_22px_55px_-32px_rgba(40,25,15,0.55)]">
        <ProductArtwork product={product} className="aspect-[4/3] w-full" />
        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
              {product.category}
            </span>
            <RatingStars rating={product.rating} compact />
          </div>
          <h3 className="mt-2 flex items-start justify-between gap-3 font-heading text-lg leading-tight font-medium tracking-tight">
            <span>{product.name}</span>
            <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition group-hover:text-primary" />
          </h3>
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {product.description}
          </p>
          <div className="mt-auto flex items-end justify-between gap-3 pt-5">
            <div>
              <p className="font-medium">{formatPrice(product.priceCents, product.currency)}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
              </p>
            </div>
            <span className="text-xs text-muted-foreground">
              {product.rating.toFixed(1)} · {product.reviewCount} reviews
            </span>
          </div>
        </div>
      </Card>
    </Link>
  )
}
