import { Link } from 'react-router-dom'

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-stone-200 bg-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="text-sm font-semibold tracking-[0.16em] text-stone-950">ACME</p>
          <p className="mt-2 max-w-md text-sm leading-6 text-stone-500">
            A clear, minimalist way to explore the ACME product catalog.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-stone-500">
          <Link to="/" className="transition-colors hover:text-orange-700">
            Browse products
          </Link>
          <span className="hidden h-1 w-1 rounded-full bg-stone-300 sm:block" />
          <span>Powered by the ACME Product Catalog</span>
        </div>
      </div>
    </footer>
  )
}
