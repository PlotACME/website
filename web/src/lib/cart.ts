import type { Product } from './catalog'

export const MAX_CART_QUANTITY = 99

export type CartItem = {
  product: Product
  quantity: number
}

export type OrderLineInput = {
  product_id: string
  quantity: number
}

export function addCartItem(
  items: CartItem[],
  product: Product,
  quantity = 1,
): CartItem[] {
  const available = maximumQuantity(product)
  if (available < 1) return items

  const existing = items.find((item) => item.product.id === product.id)
  const nextQuantity = Math.min(
    (existing?.quantity ?? 0) + Math.max(1, quantity),
    available,
  )

  if (!existing) {
    return [...items, { product, quantity: nextQuantity }]
  }

  return items.map((item) =>
    item.product.id === product.id ? { ...item, quantity: nextQuantity } : item,
  )
}

export function updateCartQuantity(
  items: CartItem[],
  productId: string,
  quantity: number,
): CartItem[] {
  if (quantity < 1) {
    return removeCartItem(items, productId)
  }

  return items.map((item) => {
    if (item.product.id !== productId) return item
    return {
      ...item,
      quantity: Math.min(quantity, maximumQuantity(item.product)),
    }
  })
}

export function removeCartItem(items: CartItem[], productId: string): CartItem[] {
  return items.filter((item) => item.product.id !== productId)
}

export function cartCount(items: CartItem[]) {
  return items.reduce((total, item) => total + item.quantity, 0)
}

export function cartSubtotal(items: CartItem[]) {
  return items.reduce(
    (total, item) => total + item.product.price * item.quantity,
    0,
  )
}

export function cartCurrency(items: CartItem[]) {
  return items[0]?.product.currency || 'USD'
}

export function cartToOrderLines(items: CartItem[]): OrderLineInput[] {
  return items.map((item) => ({
    product_id: item.product.id,
    quantity: item.quantity,
  }))
}

function maximumQuantity(product: Product) {
  const stock = product.stock === null ? MAX_CART_QUANTITY : product.stock
  return Math.max(0, Math.min(stock, MAX_CART_QUANTITY))
}
