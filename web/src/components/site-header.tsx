import { Link, NavLink } from 'react-router-dom'
import { LogIn, LogOut, UserRound } from 'lucide-react'
import { CartSheet } from '@/components/cart-sheet'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth-context'
import { cn } from 'cn'

export function SiteHeader() {
  const { user, isLoading, logout } = useAuth()

  async function handleLogout() {
    try {
      await logout()
    } catch {
      // The next session check will reconcile the header with the server.
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="group flex items-center gap-3" aria-label="ACME home">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-sm font-bold tracking-tight text-primary-foreground shadow-sm shadow-orange-500/20 transition-transform group-hover:-rotate-3">
            A
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-base font-semibold tracking-[0.18em] text-stone-950">
              ACME
            </span>
            <span className="mt-1 hidden text-[0.65rem] font-medium tracking-[0.2em] text-stone-500 uppercase sm:block">
              Product Browser
            </span>
          </span>
        </Link>

        <nav className="flex items-center gap-1" aria-label="Primary navigation">
          <NavLink
            to="/"
            className={({ isActive }) =>
              cn(
                'hidden rounded-full px-4 py-2 text-sm font-medium transition-colors sm:inline-flex',
                isActive
                  ? 'bg-orange-50 text-orange-700'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950',
              )
            }
          >
            Products
          </NavLink>
          {user && (
            <NavLink
              to="/orders"
              className={({ isActive }) =>
                cn(
                  'rounded-full px-4 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-orange-50 text-orange-700'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950',
                )
              }
            >
              Orders
            </NavLink>
          )}

          <CartSheet />
          <span className="mx-1 hidden h-6 w-px bg-stone-200 sm:block" aria-hidden="true" />

          {isLoading ? (
            <span className="ml-1 hidden h-9 w-24 animate-pulse rounded-full bg-stone-100 sm:block" />
          ) : user ? (
            <div className="ml-1 flex items-center gap-2">
              <span className="hidden items-center gap-2 rounded-full border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 md:flex">
                <UserRound className="size-3.5 text-primary" aria-hidden="true" />
                {user.name}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-full text-stone-600"
                onClick={handleLogout}
                aria-label="Sign out"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          ) : (
            <Button asChild variant="outline" size="sm" className="ml-1 rounded-full">
              <Link to="/login">
                <LogIn className="size-3.5" aria-hidden="true" />
                Sign in
              </Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  )
}
