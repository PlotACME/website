import { Coffee, Cpu, Flame, type LucideIcon } from 'lucide-react'

import { cn } from 'cn'

import type { Product } from '@/lib/api'

type ArtworkTheme = {
  icon: LucideIcon
  surface: string
  ink: string
  line: string
}

const themes: Record<string, ArtworkTheme> = {
  'everyday-goods': {
    icon: Coffee,
    surface: 'bg-[linear-gradient(145deg,#fff7ed_0%,#ffedd5_46%,#fde7d6_100%)]',
    ink: 'text-orange-950/80',
    line: 'border-orange-900/15',
  },
  'vehicles-gadgets': {
    icon: Cpu,
    surface: 'bg-[linear-gradient(145deg,#f8fafc_0%,#e2e8f0_48%,#dbe4ec_100%)]',
    ink: 'text-slate-900/80',
    line: 'border-slate-900/15',
  },
  'explosives-weapons': {
    icon: Flame,
    surface: 'bg-[linear-gradient(145deg,#fff1ed_0%,#ffe0d6_46%,#f5d4c8_100%)]',
    ink: 'text-red-950/75',
    line: 'border-red-950/15',
  },
}

const fallbackTheme = themes['everyday-goods']

function hash(value: string) {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index)
    hash |= 0
  }
  return Math.abs(hash)
}

type ProductArtworkProps = {
  product: Pick<Product, 'slug' | 'name' | 'category' | 'categorySlug' | 'badge'>
  className?: string
  compact?: boolean
}

export function ProductArtwork({ product, className, compact = false }: ProductArtworkProps) {
  const theme = themes[product.categorySlug] ?? fallbackTheme
  const variant = hash(product.slug) % 3
  const Icon = theme.icon

  return (
    <div
      className={cn('relative isolate overflow-hidden', theme.surface, className)}
      role="img"
      aria-label={`${product.name}, ${product.category}`}
    >
      <div
        className={cn(
          'absolute inset-0 opacity-60',
          variant === 0 &&
            'bg-[linear-gradient(90deg,transparent_49.6%,rgba(255,255,255,0.7)_50%,transparent_50.4%),linear-gradient(transparent_49.6%,rgba(255,255,255,0.7)_50%,transparent_50.4%)] bg-[size:48px_48px]',
          variant === 1 &&
            'bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.85)_1px,transparent_0)] bg-[size:22px_22px]',
          variant === 2 &&
            'bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.55)_0px,rgba(255,255,255,0.55)_1px,transparent_1px,transparent_18px)]',
        )}
      />
      <div className={cn('absolute -right-10 -top-12 size-48 rounded-full border', theme.line)} />
      <div className={cn('absolute -bottom-16 -left-10 size-56 rounded-full border', theme.line)} />
      <div className={cn('absolute right-6 bottom-5 size-20 rounded-full border', theme.line)} />

      <div className="relative flex h-full flex-col justify-between p-5">
        <div className="flex items-start justify-between gap-3">
          <span
            className={cn(
              'rounded-full border bg-white/55 px-2.5 py-1 text-[10px] font-medium tracking-[0.16em] uppercase backdrop-blur-sm',
              theme.line,
              theme.ink,
            )}
          >
            {product.category}
          </span>
          {product.badge && (
            <span className="rounded-full bg-foreground px-2.5 py-1 text-[10px] font-medium tracking-[0.12em] text-background uppercase">
              {product.badge}
            </span>
          )}
        </div>

        <div className="flex items-end justify-between">
          <Icon
            className={cn(
              'size-20 stroke-[1.1] transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-105',
              theme.ink,
              compact && 'size-14',
            )}
          />
          {!compact && (
            <span
              className={cn(
                'mb-1 max-w-32 text-right font-mono text-[10px] leading-tight tracking-[0.14em] uppercase opacity-70',
                theme.ink,
              )}
            >
              {product.name}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
