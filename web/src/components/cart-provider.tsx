import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  addCartItem,
  cartCount,
  cartSubtotal,
  removeCartItem,
  updateCartQuantity,
  type CartItem,
} from '@/lib/cart'
import { CartContext, type CartContextValue } from '@/lib/cart-context'
import type { Product } from '@/lib/catalog'

const STORAGE_KEY = 'acme.cart.v1'

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(readStoredCart)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Browsing can continue when storage is unavailable.
    }
  }, [items])

  const add = useCallback((product: Product, quantity = 1) => {
    setItems((current) => addCartItem(current, product, quantity))
  }, [])

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    setItems((current) => updateCartQuantity(current, productId, quantity))
  }, [])

  const remove = useCallback((productId: string) => {
    setItems((current) => removeCartItem(current, productId))
  }, [])

  const clear = useCallback(() => {
    setItems([])
  }, [])

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: cartCount(items),
      subtotal: cartSubtotal(items),
      add,
      updateQuantity,
      remove,
      clear,
    }),
    [items, add, updateQuantity, remove, clear],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []

    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed
      .filter(isCartItem)
      .filter((item) => item.product.stock === null || item.product.stock > 0)
      .map((item) => ({
        product: item.product,
        quantity: Math.max(
          1,
          Math.min(
            99,
            item.product.stock ?? 99,
            Math.floor(item.quantity),
          ),
        ),
      }))
  } catch {
    return []
  }
}

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== 'object') return false
  const item = value as { product?: unknown; quantity?: unknown }
  if (typeof item.quantity !== 'number' || !Number.isFinite(item.quantity)) return false
  if (!item.product || typeof item.product !== 'object') return false

  const product = item.product as Partial<Product>
  return (
    typeof product.id === 'string' &&
    typeof product.name === 'string' &&
    typeof product.description === 'string' &&
    typeof product.category === 'string' &&
    typeof product.price === 'number' &&
    typeof product.currency === 'string' &&
    (typeof product.image_url === 'string' || product.image_url === null) &&
    (typeof product.stock === 'number' || product.stock === null) &&
    (typeof product.rating === 'number' || product.rating === null)
  )
}
