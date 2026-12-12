import { Star } from 'lucide-react'

import { cn } from 'cn'

type RatingStarsProps = {
  rating: number
  reviewCount?: number
  compact?: boolean
  className?: string
}

export function RatingStars({ rating, reviewCount, compact = false, className }: RatingStarsProps) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="flex items-center gap-0.5" aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <Star
            key={index}
            className={cn(
              'size-3.5',
              index < Math.round(rating)
                ? 'fill-primary text-primary'
                : 'fill-muted text-muted-foreground/30',
            )}
          />
        ))}
      </div>
      <span className={cn('text-xs text-muted-foreground', compact && 'sr-only')}>
        {rating.toFixed(1)}
        {reviewCount != null && ` (${reviewCount})`}
      </span>
    </div>
  )
}
