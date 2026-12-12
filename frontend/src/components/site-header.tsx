import { Menu, Search } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'

import { cn } from 'cn'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

const navigation = [
  { label: 'Shop all', to: '/products' },
  { label: 'Everyday Goods', to: '/products?category=everyday-goods' },
  { label: 'Vehicles & Gadgets', to: '/products?category=vehicles-gadgets' },
  { label: 'Explosives & Weapons', to: '/products?category=explosives-weapons' },
]

function Wordmark() {
  return (
    <Link to="/" className="group flex items-center gap-2.5" aria-label="ACME home">
      <span className="relative flex size-8 items-center justify-center overflow-hidden rounded-lg bg-primary text-primary-foreground shadow-sm">
        <span className="absolute size-5 rotate-45 rounded-[3px] border border-primary-foreground/45" />
        <span className="size-1.5 rounded-full bg-primary-foreground" />
      </span>
      <span className="font-heading text-lg font-semibold tracking-[0.16em]">ACME</span>
    </Link>
  )
}

export function SiteHeader() {
  const navigate = useNavigate()
  const [term, setTerm] = useState('')

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = term.trim()
    navigate(query ? `/products?q=${encodeURIComponent(query)}` : '/products')
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-5 px-4 sm:px-6 lg:px-8">
        <Wordmark />

        <nav className="ml-4 hidden items-center gap-1 lg:flex">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3 py-2 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground',
                  isActive && 'bg-muted text-foreground',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <form onSubmit={onSearch} className="ml-auto hidden w-64 items-center md:flex">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search products"
              aria-label="Search products"
              className="h-9 rounded-full bg-muted/60 pl-9"
            />
          </div>
        </form>

        <Button asChild variant="ghost" size="icon" className="ml-auto md:hidden">
          <Link to="/products" aria-label="Search products">
            <Search />
          </Link>
        </Button>

        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="lg:hidden" aria-label="Open menu">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-80">
            <SheetHeader>
              <SheetTitle>Browse ACME</SheetTitle>
            </SheetHeader>
            <nav className="flex flex-col gap-1 px-4">
              <Link
                to="/"
                className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-muted"
              >
                Home
              </Link>
              {navigation.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto border-t p-4 text-xs leading-relaxed text-muted-foreground">
              Clear, considered products across three collections. Browse at your own pace.
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
