import { describe, expect, it } from 'vitest'
import { categoriesFor, filterProducts, formatPrice, type Product } from './catalog'

const products: Product[] = [
  {
    id: 'mug',
    name: 'Stoneware Mug',
    description: 'A hand-glazed mug.',
    category: 'Everyday Goods',
    price: 22,
    currency: 'USD',
    image_url: '/products/stoneware-mug.svg',
    stock: 10,
    rating: 4.9,
  },
  {
    id: 'case',
    name: 'Range Safety Case',
    description: 'A lockable case.',
    category: 'Explosives & Weapons',
    price: 67,
    currency: 'USD',
    image_url: '/products/range-case.svg',
    stock: 0,
    rating: 4.6,
  },
  {
    id: 'bank',
    name: 'Solar Power Bank',
    description: 'A rugged power bank.',
    category: 'Vehicles & Gadgets',
    price: 79,
    currency: 'USD',
    image_url: null,
    stock: 3,
    rating: 4.5,
  },
]

describe('catalog helpers', () => {
  it('formats whole-dollar prices without cents', () => {
    expect(formatPrice(48)).toBe('$48')
    expect(formatPrice(48.5)).toBe('$48.50')
    expect(formatPrice(12, 'not-a-currency')).toBe('$12')
  })

  it('orders categories by the ACME catalog order', () => {
    expect(categoriesFor(products)).toEqual([
      'Everyday Goods',
      'Vehicles & Gadgets',
      'Explosives & Weapons',
    ])
  })

  it('treats the all-products option as unfiltered', () => {
    expect(filterProducts(products, { category: 'All products' })).toHaveLength(products.length)
  })

  it('filters by search text and category', () => {
    expect(filterProducts(products, { query: 'mug' }).map((product) => product.id)).toEqual([
      'mug',
    ])
    expect(
      filterProducts(products, { category: 'Vehicles & Gadgets' }).map((product) => product.id),
    ).toEqual(['bank'])
  })

  it('sorts by price, name, and rating', () => {
    expect(filterProducts(products, { sort: 'price-asc' })[0].id).toBe('mug')
    expect(filterProducts(products, { sort: 'price-desc' })[0].id).toBe('bank')
    expect(filterProducts(products, { sort: 'name-asc' })[0].id).toBe('case')
    expect(filterProducts(products, { sort: 'rating-desc' })[0].id).toBe('mug')
  })
})
