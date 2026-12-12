import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-28 text-center">
      <p className="font-mono text-sm tracking-[0.2em] text-primary uppercase">404</p>
      <h1 className="mt-4 font-heading text-4xl font-semibold tracking-tight">
        This page is not in the catalog
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        The address may have moved, or the product may no longer be listed. The full catalog is a
        good place to start again.
      </p>
      <Button asChild className="mt-7">
        <Link to="/products">
          <ArrowLeft /> Browse products
        </Link>
      </Button>
    </div>
  )
}
