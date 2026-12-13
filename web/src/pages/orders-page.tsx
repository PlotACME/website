import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  ChevronRight,
  LockKeyhole,
  Package,
  PackageOpen,
  ReceiptText,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/lib/auth-context'
import { formatPrice } from '@/lib/catalog'
import { fetchOrders, formatOrderDate, orderStatusLabel, type Order } from '@/lib/orders'

type OrdersResult =
  | { userId: number; orders: Order[] }
  | { userId: number; error: string }

export function OrdersPage() {
  const { user, isLoading: authLoading } = useAuth()
  const [result, setResult] = useState<OrdersResult | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!user) return

    const controller = new AbortController()

    fetchOrders(controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) {
          setResult({ userId: user.id, orders: response.orders })
        }
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        if (controller.signal.aborted) return
        setResult({
          userId: user.id,
          error:
            requestError instanceof Error
              ? requestError.message
              : 'Could not load your orders.',
        })
      })

    return () => controller.abort()
  }, [user, reloadKey])

  const currentResult = user && result?.userId === user.id ? result : null
  const orders = currentResult && 'orders' in currentResult ? currentResult.orders : null
  const error = currentResult && 'error' in currentResult ? currentResult.error : null
  const isFetching = Boolean(user && currentResult === null)

  function retryOrders() {
    setResult(null)
    setReloadKey((key) => key + 1)
  }

  if (authLoading || isFetching) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="h-9 w-56" />
        <div className="mt-3 space-y-2">
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
        <div className="mt-8 space-y-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-40 rounded-2xl" />
          ))}
        </div>
      </main>
    )
  }

  if (!user) {
    return (
      <main className="mx-auto flex min-h-[60vh] w-full max-w-2xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
        <span className="grid size-16 place-items-center rounded-full bg-orange-50 text-orange-600">
          <LockKeyhole className="size-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-stone-950">
          Sign in to view your orders
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-stone-500">
          Your order history is private to your ACME account.
        </p>
        <Button asChild size="lg" className="mt-6 h-11 rounded-xl px-6">
          <Link to={`/login?next=${encodeURIComponent('/orders')}`}>Sign in</Link>
        </Button>
      </main>
    )
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-orange-700 uppercase">
            <ReceiptText className="size-4" aria-hidden="true" />
            Order manager
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-stone-950 sm:text-5xl">
            Your orders
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-stone-600">
            Every order captured from the ACME website appears here.
          </p>
        </div>
        <Button asChild variant="outline" className="rounded-full">
          <Link to="/">Browse products</Link>
        </Button>
      </div>

      {error ? (
        <div className="mt-10 rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
          <ReceiptText className="mx-auto size-10 text-red-400" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-stone-950">
            Your orders are taking a moment
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-600">{error}</p>
          <Button className="mt-5" onClick={retryOrders}>
            Try again
          </Button>
        </div>
      ) : orders && orders.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-stone-300 bg-white p-12 text-center">
          <PackageOpen className="mx-auto size-10 text-stone-300" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-stone-950">No orders yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
            Once you place an order, it will be captured here with its current status.
          </p>
          <Button asChild className="mt-5 rounded-xl">
            <Link to="/">Start shopping</Link>
          </Button>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {orders?.map((order) => {
            const itemCount = order.items.reduce(
              (total, item) => total + item.quantity,
              0,
            )

            return (
              <Link
                key={order.id}
                to={`/orders/${order.id}`}
                className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-orange-500/40"
              >
                <Card className="gap-0 overflow-hidden border border-stone-200/80 bg-white py-0 transition-all duration-200 group-hover:border-orange-200 group-hover:shadow-lg group-hover:shadow-stone-900/5">
                  <CardContent className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium tracking-[0.16em] text-stone-500 uppercase">
                          Order
                        </p>
                        <h2 className="mt-1 text-xl font-semibold tracking-tight text-stone-950">
                          {order.number}
                        </h2>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge className="border-0 bg-orange-50 px-3 py-1 text-orange-800">
                          {orderStatusLabel(order.status)}
                        </Badge>
                        <ChevronRight
                          className="size-5 text-stone-300 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-600"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    <p className="mt-4 line-clamp-2 text-sm leading-6 text-stone-600">
                      {order.items
                        .map((item) => `${item.quantity} × ${item.name}`)
                        .join(', ')}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-stone-100 pt-4 text-xs font-medium text-stone-500">
                      <span className="flex items-center gap-2">
                        <CalendarDays className="size-4 text-stone-400" aria-hidden="true" />
                        {formatOrderDate(order.placed_at)}
                      </span>
                      <span className="flex items-center gap-2">
                        <Package className="size-4 text-stone-400" aria-hidden="true" />
                        {itemCount} {itemCount === 1 ? 'item' : 'items'}
                      </span>
                      <span className="ml-auto text-sm font-semibold text-stone-950">
                        {formatPrice(order.total, order.currency)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </main>
  )
}
