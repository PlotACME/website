import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Minus, PackageOpen, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { ProductImage } from '@/components/product-image'
import { formatPrice } from '@/lib/catalog'
import { useCart } from '@/lib/cart-context'

export function CartSheet() {
  const { items, count, subtotal, updateQuantity, remove } = useCart()
  const [open, setOpen] = useState(false)
  const currency = items[0]?.product.currency || 'USD'

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="relative ml-1 rounded-full"
          aria-label={`Shopping bag with ${count} ${count === 1 ? 'item' : 'items'}`}
        >
          <ShoppingBag className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Bag</span>
          {count > 0 && (
            <span className="absolute -top-1.5 -right-1.5 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[0.65rem] leading-5 font-semibold text-primary-foreground shadow-sm">
              {count}
            </span>
          )}
        </Button>
      </SheetTrigger>

      <SheetContent className="w-full gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-stone-200 p-5 pr-12">
          <SheetTitle className="text-xl font-semibold tracking-tight text-stone-950">
            Your bag
          </SheetTitle>
          <SheetDescription>
            {count === 0
              ? 'Your next ACME essential will show up here.'
              : `${count} ${count === 1 ? 'item' : 'items'} ready to order.`}
          </SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-orange-50 text-orange-600">
              <PackageOpen className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-lg font-semibold text-stone-950">Your bag is empty</h2>
            <p className="mt-2 max-w-xs text-sm leading-6 text-stone-500">
              Browse the catalog and add something useful, beautiful, or both.
            </p>
            <Button asChild className="mt-6 rounded-xl" onClick={() => setOpen(false)}>
              <Link to="/">Browse products</Link>
            </Button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5">
            <ul className="divide-y divide-stone-100">
              {items.map((item) => {
                const maxReached =
                  item.quantity >= 99 ||
                  (item.product.stock !== null && item.quantity >= item.product.stock)

                return (
                  <li key={item.product.id} className="flex gap-4 py-5">
                    <Link
                      to={`/products/${encodeURIComponent(item.product.id)}`}
                      onClick={() => setOpen(false)}
                      className="size-20 shrink-0 overflow-hidden rounded-xl bg-stone-100"
                    >
                      <ProductImage product={item.product} />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/products/${encodeURIComponent(item.product.id)}`}
                            onClick={() => setOpen(false)}
                            className="line-clamp-2 text-sm font-semibold text-stone-950 transition-colors hover:text-orange-700"
                          >
                            {item.product.name}
                          </Link>
                          <p className="mt-1 text-xs font-medium text-stone-500">
                            {formatPrice(item.product.price, item.product.currency)} each
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(item.product.id)}
                          className="grid size-7 shrink-0 place-items-center rounded-full text-stone-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          aria-label={`Remove ${item.product.name} from your bag`}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <div className="flex items-center rounded-full border border-stone-200 bg-white p-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="rounded-full"
                            onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                            aria-label={`Decrease ${item.product.name} quantity`}
                          >
                            <Minus className="size-3.5" aria-hidden="true" />
                          </Button>
                          <span className="w-7 text-center text-sm font-semibold text-stone-800">
                            {item.quantity}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="rounded-full"
                            onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                            disabled={maxReached}
                            aria-label={`Increase ${item.product.name} quantity`}
                          >
                            <Plus className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                        <span className="text-sm font-semibold text-stone-950">
                          {formatPrice(
                            item.product.price * item.quantity,
                            item.product.currency,
                          )}
                        </span>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {items.length > 0 && (
          <SheetFooter className="border-t border-stone-200 bg-stone-50/80 p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-stone-600">Subtotal</span>
              <span className="text-lg font-semibold tracking-tight text-stone-950">
                {formatPrice(subtotal, currency)}
              </span>
            </div>
            <p className="text-xs leading-5 text-stone-500">
              Shipping and taxes are confirmed when your order is reviewed.
            </p>
            <Button asChild size="lg" className="mt-1 h-11 w-full rounded-xl">
              <Link to="/checkout" onClick={() => setOpen(false)}>
                Proceed to checkout
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}
