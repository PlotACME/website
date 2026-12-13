import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  LockKeyhole,
  PackageOpen,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { validateEmail } from '@/lib/auth'
import { useAuth } from '@/lib/auth-context'
import { cartCurrency, cartToOrderLines } from '@/lib/cart'
import { useCart } from '@/lib/cart-context'
import { formatPrice } from '@/lib/catalog'
import { createOrder } from '@/lib/orders'

type CheckoutForm = {
  name: string
  email: string
  address: string
  city: string
  postal_code: string
  country: string
}

export function CheckoutPage() {
  const { user, isLoading } = useAuth()
  const { items, subtotal, clear } = useCart()
  const navigate = useNavigate()
  const [edited, setEdited] = useState<Partial<CheckoutForm>>({})
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form: CheckoutForm = {
    name: edited.name ?? user?.name ?? '',
    email: edited.email ?? user?.email ?? '',
    address: edited.address ?? '',
    city: edited.city ?? '',
    postal_code: edited.postal_code ?? '',
    country: edited.country ?? '',
  }

  const currency = cartCurrency(items)

  function updateField(field: keyof CheckoutForm, value: string) {
    setEdited((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (!user) {
      setError('Sign in before placing your order.')
      return
    }

    const validationError = validateCheckoutForm(form)
    if (validationError) {
      setError(validationError)
      return
    }

    setIsSubmitting(true)
    try {
      const order = await createOrder({
        items: cartToOrderLines(items),
        customer: {
          name: form.name.trim(),
          email: form.email.trim(),
        },
        shipping: {
          address: form.address.trim(),
          city: form.city.trim(),
          postal_code: form.postal_code.trim(),
          country: form.country.trim(),
        },
      })
      clear()
      navigate(`/orders/${order.id}`, {
        replace: true,
        state: { justPlaced: true },
      })
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Could not place your order. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="h-8 w-48" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <Skeleton className="h-[32rem] rounded-3xl" />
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
          Sign in to place your order
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-stone-500">
          Your bag is saved. Sign in or create an ACME account so we can attach the order to
          you and keep it in your order history.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="h-11 rounded-xl px-6">
            <Link to={`/login?next=${encodeURIComponent('/checkout')}`}>Sign in</Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="h-11 rounded-xl px-6">
            <Link to={`/register?next=${encodeURIComponent('/checkout')}`}>Create an account</Link>
          </Button>
        </div>
      </main>
    )
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto flex min-h-[60vh] w-full max-w-2xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
        <span className="grid size-16 place-items-center rounded-full bg-stone-100 text-stone-400">
          <PackageOpen className="size-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-stone-950">
          Your bag is empty
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-stone-500">
          Add a product to your bag before heading to checkout.
        </p>
        <Button asChild size="lg" className="mt-6 h-11 rounded-xl px-6">
          <Link to="/">Browse products</Link>
        </Button>
      </main>
    )
  }

  return (
    <main className="bg-[radial-gradient(circle_at_85%_0%,rgba(249,115,22,0.09),transparent_32%)]">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 transition-colors hover:text-orange-700"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Continue shopping
        </Link>

        <div className="mt-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-orange-700 uppercase">
              <ShoppingBag className="size-4" aria-hidden="true" />
              Order capturing
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-stone-950 sm:text-5xl">
              Place your order
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-stone-600">
              Review your bag, add delivery details, and we will capture the order for
              processing.
            </p>
          </div>
          <span className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Secure checkout
          </span>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          <Card className="rounded-3xl border border-stone-200/80 bg-white shadow-sm shadow-stone-900/5">
            <CardHeader className="border-b border-stone-100 px-6 py-5">
              <CardTitle className="text-xl font-semibold tracking-tight text-stone-950">
                Delivery details
              </CardTitle>
            </CardHeader>
            <CardContent className="px-6 py-6">
              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label htmlFor="checkout-name" className="text-sm font-medium text-stone-800">
                      Full name
                    </label>
                    <Input
                      id="checkout-name"
                      value={form.name}
                      onChange={(event) => updateField('name', event.target.value)}
                      autoComplete="name"
                      placeholder="Ferris Mueller"
                      className="h-11 rounded-xl border-stone-200 bg-white"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="checkout-email" className="text-sm font-medium text-stone-800">
                      Email address
                    </label>
                    <Input
                      id="checkout-email"
                      type="email"
                      value={form.email}
                      onChange={(event) => updateField('email', event.target.value)}
                      autoComplete="email"
                      placeholder="you@example.com"
                      className="h-11 rounded-xl border-stone-200 bg-white"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="checkout-address" className="text-sm font-medium text-stone-800">
                    Street address
                  </label>
                  <Input
                    id="checkout-address"
                    value={form.address}
                    onChange={(event) => updateField('address', event.target.value)}
                    autoComplete="street-address"
                    placeholder="1 ACME Way"
                    className="h-11 rounded-xl border-stone-200 bg-white"
                    required
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-3">
                  <div className="space-y-2 sm:col-span-1">
                    <label htmlFor="checkout-city" className="text-sm font-medium text-stone-800">
                      City
                    </label>
                    <Input
                      id="checkout-city"
                      value={form.city}
                      onChange={(event) => updateField('city', event.target.value)}
                      autoComplete="address-level2"
                      placeholder="Springfield"
                      className="h-11 rounded-xl border-stone-200 bg-white"
                      required
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-1">
                    <label
                      htmlFor="checkout-postal"
                      className="text-sm font-medium text-stone-800"
                    >
                      Postal code
                    </label>
                    <Input
                      id="checkout-postal"
                      value={form.postal_code}
                      onChange={(event) => updateField('postal_code', event.target.value)}
                      autoComplete="postal-code"
                      placeholder="12345"
                      className="h-11 rounded-xl border-stone-200 bg-white"
                      required
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-1">
                    <label
                      htmlFor="checkout-country"
                      className="text-sm font-medium text-stone-800"
                    >
                      Country
                    </label>
                    <Input
                      id="checkout-country"
                      value={form.country}
                      onChange={(event) => updateField('country', event.target.value)}
                      autoComplete="country-name"
                      placeholder="United States"
                      className="h-11 rounded-xl border-stone-200 bg-white"
                      required
                    />
                  </div>
                </div>

                {error && (
                  <p
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                    role="alert"
                  >
                    {error}
                  </p>
                )}

                <div className="rounded-2xl border border-orange-100 bg-orange-50/60 p-4 text-xs leading-5 text-stone-600">
                  <p className="flex items-start gap-2">
                    <Truck className="mt-0.5 size-4 shrink-0 text-orange-700" aria-hidden="true" />
                    Delivery is free in this preview. Your order will appear in your order
                    history as soon as it is captured.
                  </p>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="h-12 w-full rounded-xl text-base"
                  disabled={isSubmitting}
                >
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  {isSubmitting ? 'Placing order…' : 'Place order'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-stone-200/80 bg-white shadow-sm shadow-stone-900/5 lg:sticky lg:top-24">
            <CardHeader className="border-b border-stone-100 px-6 py-5">
              <CardTitle className="text-xl font-semibold tracking-tight text-stone-950">
                Order summary
              </CardTitle>
            </CardHeader>
            <CardContent className="px-6 py-5">
              <ul className="divide-y divide-stone-100">
                {items.map((item) => (
                  <li
                    key={item.product.id}
                    className="flex items-start justify-between gap-4 py-4 first:pt-0"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/products/${encodeURIComponent(item.product.id)}`}
                        className="text-sm font-semibold text-stone-950 transition-colors hover:text-orange-700"
                      >
                        {item.product.name}
                      </Link>
                      <p className="mt-1 text-xs text-stone-500">
                        {item.quantity} × {formatPrice(item.product.price, item.product.currency)}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-stone-950">
                      {formatPrice(
                        item.product.price * item.quantity,
                        item.product.currency,
                      )}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 space-y-3 border-t border-stone-100 pt-5 text-sm">
                <div className="flex items-center justify-between text-stone-600">
                  <span>Subtotal</span>
                  <span className="font-medium text-stone-950">
                    {formatPrice(subtotal, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-stone-600">
                  <span>Delivery</span>
                  <span className="font-medium text-emerald-700">Free</span>
                </div>
                <div className="flex items-center justify-between border-t border-stone-100 pt-3 text-base">
                  <span className="font-semibold text-stone-950">Total</span>
                  <span className="text-xl font-semibold tracking-tight text-stone-950">
                    {formatPrice(subtotal, currency)}
                  </span>
                </div>
              </div>

              <p className="mt-5 text-xs leading-5 text-stone-500">
                By placing this order, you confirm that the delivery details above are
                correct. Payment is not collected in this preview.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  )
}

function validateCheckoutForm(form: CheckoutForm) {
  if (!form.name.trim() || form.name.trim().length > 100) {
    return 'Enter a name between 1 and 100 characters.'
  }
  if (validateEmail(form.email)) {
    return 'Enter a valid email address.'
  }
  if (!form.address.trim()) return 'Enter a street address.'
  if (!form.city.trim()) return 'Enter a city.'
  if (!form.postal_code.trim()) return 'Enter a postal code.'
  if (!form.country.trim()) return 'Enter a country.'
  return null
}
