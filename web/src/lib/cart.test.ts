import { describe, expect, it } from 'vitest'
import {
  addCartItem,
  cartCount,
  cartSubtotal,
  cartToOrderLines,
  removeCartItem,
  updateCartQuantity,
  type CartItem,
} from './cart'
import type { Product } from './catalog'

const mug: Product = {
  id: 'mug',
  name: 'Stoneware Mug',
  description: 'A hand-glazed mug.',
  category: 'Everyday Goods',
  price: 22,
  currency: 'USD',
  image_url: '/products/stoneware-mug.svg',
  stock: 3,
  rating: 4.9,
}

const scarf: Product = {
  id: 'scarf',
  name: 'Linen Scarf',
  description: 'A lightweight linen scarf.',
  category: 'Everyday Goods',
  price: 18.5,
  currency: 'USD',
  image_url: null,
  stock: null,
  rating: 4.7,
}

describe('cart helpers', () => {
  it('adds products and merges repeated lines', () => {
    const once = addCartItem([], mug)
    const twice = addCartItem(once, mug)

    expect(twice).toHaveLength(1)
    expect(twice[0].quantity).toBe(2)
    expect(cartCount(twice)).toBe(2)
  })

  it('never exceeds available stock', () => {
    const items = addCartItem([], mug, 10)
    expect(items[0].quantity).toBe(3)

    const unchanged = updateCartQuantity(items, mug.id, 8)
    expect(unchanged[0].quantity).toBe(3)
  })

  it('caps products without stock limits at ninety-nine', () => {
    const items = addCartItem([], scarf, 120)
    expect(items[0].quantity).toBe(99)
  })

  it('removes a line when its quantity drops below one', () => {
    const items: CartItem[] = [{ product: mug, quantity: 2 }]
    expect(updateCartQuantity(items, mug.id, 0)).toEqual([])
    expect(removeCartItem(items, mug.id)).toEqual([])
  })

  it('calculates subtotal and order input', () => {
    const items: CartItem[] = [
      { product: mug, quantity: 2 },
      { product: scarf, quantity: 1 },
    ]

    expect(cartSubtotal(items)).toBe(62.5)
    expect(cartToOrderLines(items)).toEqual([
      { product_id: 'mug', quantity: 2 },
      { product_id: 'scarf', quantity: 1 },
    ])
  })
})
