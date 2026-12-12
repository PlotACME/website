import { useState } from 'react'
import { cn } from 'cn'
import { imageFor, type Product } from '@/lib/catalog'

type ProductImageProps = {
  product: Product
  className?: string
  priority?: boolean
}

export function ProductImage({ product, className, priority = false }: ProductImageProps) {
  const [source, setSource] = useState(imageFor(product))

  return (
    <img
      src={source}
      alt={product.name}
      loading={priority ? 'eager' : 'lazy'}
      onError={() => {
        const fallback = imageFor({ ...product, image_url: null })
        if (source !== fallback) setSource(fallback)
      }}
      className={cn('h-full w-full object-cover', className)}
    />
  )
}
