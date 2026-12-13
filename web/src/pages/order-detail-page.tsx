import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  LockKeyhole,
  Mail,
  MapPin,
  Package,
  ReceiptText,
  Truck,
  UserRound,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/lib/auth-context'
import { formatPrice } from '@/lib/catalog'
import {
  fetchOrder,
  formatOrderDate,
  orderStatusLabel,
  type Order,
} from '@/lib/orders'

type OrderResult =
  | { id: string; order: Order }
  | { id: string; error: string }

export function OrderDetailPage() {
  const { id = '' } = useParams()
  const location = useLocation()
  const { user, isLoading: authLoading } = useAuth()
  const [result, setResult] = useState<OrderResult | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const justPlaced = Boolean(
    (location.state as { justPlaced?: boolean } | null)?.justPlaced,
  )

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (!user || !id) return

    const controller = new AbortController()

    fetchOrder(id, controller.signal)
      .then((order) => {
        if (!controller.signal.aborted) setResult({ id, order })
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        if (controller.signal.aborted) return
        setResult({
          id,
          error:
            requestError instanceof Error
              ? requestError.message
              : 'Could not load this order.',
        })
      })

    return () => controller.abort()
  }, [user, id, reloadKey])

  const currentResult = result?.id === id ? result : null
  const order = currentResult && 'order' in currentResult ? currentResult.order : null
  const error = currentResult && 'error' in currentResult ? currentResult.error : null
  const isFetching = Boolean(user && id && currentResult === null)

  function retryOrder() {
    setResult(null)
    setReloadKey((key) => key + 1)
  }

  if (authLoading || isFetching) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-6 h-10 w-72 max-w-full" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Skeleton className="h-96 rounded-3xl" />
          <Skeleton className="h-96 rounded-3xl" />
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
          Sign in to view this order
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-stone-500">
          Orders are attached to your ACME account and are only visible to you.
        </p>
        <Button asChild size="lg" className="mt-6 h-11 rounded-xl px-6">
          <Link to={`/login?next=${encodeURIComponent(`/orders/${id}`)}`}>Sign in</Link>
        </Button>
      </main>
    )
  }

  if (error || !order) {
    return (
      <main className="mx-auto flex min-h-[60vh] w-full max-w-2xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
        <ReceiptText className="size-12 text-stone-300" aria-hidden="true" />
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-stone-950">
          Order not found
        </h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-stone-500">
          {error ?? 'This order may have moved or belongs to another account.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link to="/orders">View your orders</Link>
          </Button>
          {error && (
            <Button variant="outline" onClick={retryOrder}>
              Try again
            </Button>
          )}
        </div>
      </main>
    )
  }

  const itemCount = order.items.reduce((total, item) => total + item.quantity, 0)

  return (
    <main className="bg-[radial-gradient(circle_at_85%_0%,rgba(249,115,22,0.08),transparent_30%)]">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 transition-colors hover:text-orange-700"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to your orders
        </Link>

        {justPlaced && (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">Your order has been placed.</p>
              <p className="mt-1 text-sm leading-6 text-emerald-800">
                We captured it successfully and it is now being processed.
              </p>
            </div>
          </div>
        )}

        <div className="mt-7 flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-orange-700 uppercase">
              <ReceiptText className="size-4" aria-hidden="true" />
              Order details
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-stone-950 sm:text-5xl">
              {order.number}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-stone-500">
              <span className="flex items-center gap-2">
                <CalendarDays className="size-4 text-stone-400" aria-hidden="true" />
                Placed {formatOrderDate(order.placed_at)}
              </span>
              <span className="flex items-center gap-2">
                <Package className="size-4 text-stone-400" aria-hidden="true" />
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </span>
            </div>
          </div>
          <Badge className="border-0 bg-orange-50 px-4 py-1.5 text-sm text-orange-800">
            {orderStatusLabel(order.status)}
          </Badge>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
          <Card className="rounded-3xl border border-stone-200/80 bg-white shadow-sm shadow-stone-900/5">
            <CardHeader className="border-b border-stone-100 px-6 py-5">
              <CardTitle className="text-xl font-semibold tracking-tight text-stone-950">
                Items in this order
              </CardTitle>
            </CardHeader>
            <CardContent className="px-6 py-2">
              <ul className="divide-y divide-stone-100">
                {order.items.map((item) => (
                  <li key={item.product_id} className="flex gap-4 py-5">
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-700">
                      <Package className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <Link
                            to={`/products/${encodeURIComponent(item.product_id)}`}
                            className="font-semibold text-stone-950 transition-colors hover:text-orange-700"
                          >
                            {item.name}
                          </Link>
                          <p className="mt-1 text-xs text-stone-500">
                            {item.quantity} × {formatPrice(item.unit_price, item.currency)}
                          </p>
                        </div>
                        <span className="font-semibold text-stone-950">
                          {formatPrice(item.line_total, item.currency)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <Separator className="my-2" />

              <div className="space-y-3 py-5 text-sm">
                <div className="flex items-center justify-between text-stone-600">
                  <span>Subtotal</span>
                  <span className="font-medium text-stone-950">
                    {formatPrice(order.subtotal, order.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-stone-600">
                  <span>Delivery</span>
                  <span className="font-medium text-emerald-700">Free</span>
                </div>
                <div className="flex items-center justify-between border-t border-stone-100 pt-3 text-base">
                  <span className="font-semibold text-stone-950">Total</span>
                  <span className="text-xl font-semibold tracking-tight text-stone-950">
                    {formatPrice(order.total, order.currency)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="rounded-3xl border border-stone-200/80 bg-white shadow-sm shadow-stone-900/5">
              <CardHeader className="border-b border-stone-100 px-6 py-5">
                <CardTitle className="flex items-center gap-2 text-xl font-semibold tracking-tight text-stone-950">
                  <Truck className="size-5 text-primary" aria-hidden="true" />
                  Delivery
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5 px-6 py-5 text-sm">
                <div className="flex items-start gap-3">
                  <UserRound className="mt-0.5 size-4 shrink-0 text-stone-400" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-stone-950">{order.customer.name}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-stone-500">
                      <Mail className="size-3.5" aria-hidden="true" />
                      {order.customer.email}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-stone-400" aria-hidden="true" />
                  <address className="not-italic leading-6 text-stone-600">
                    {order.shipping.address}
                    <br />
                    {order.shipping.city}, {order.shipping.postal_code}
                    <br />
                    {order.shipping.country}
                  </address>
                </div>
              </CardContent>
            </Card>

            <div className="rounded-3xl border border-stone-200 bg-stone-50 p-5 text-sm text-stone-600">
              <p className="font-medium text-stone-950">What happens next?</p>
              <p className="mt-2 leading-6">
                The order is captured by the ACME website and passed to the order management
                team for processing. You can return to this page any time to review it.
              </p>
              <Button asChild variant="outline" className="mt-4 rounded-xl bg-white">
                <Link to="/">Continue shopping</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
