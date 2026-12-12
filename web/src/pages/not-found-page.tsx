import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-3xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
      <Compass className="size-12 text-orange-400" aria-hidden="true" />
      <p className="mt-5 text-xs font-semibold tracking-[0.2em] text-orange-700 uppercase">
        404
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-950">
        This page is off the map
      </h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-stone-500">
        The page you are looking for does not exist. Head back to the catalog to keep browsing.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Browse products</Link>
      </Button>
    </main>
  )
}
