import { createContext, useContext } from 'react'
import type { CartItem } from './cart'
import type { Product } from './catalog'

export type CartContextValue = {
  items: CartItem[]
  count: number
  subtotal: number
  add: (product: Product, quantity?: number) => void
  updateQuantity: (productId: string, quantity: number) => void
  remove: (productId: string) => void
  clear: () => void
}

export const CartContext = createContext<CartContextValue | null>(null)

export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart must be used inside a CartProvider')
  }
  return context
}
