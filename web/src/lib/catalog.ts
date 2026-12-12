export type Product = {
  id: string
  name: string
  description: string
  category: string
  price: number
  currency: string
  image_url: string | null
  stock: number | null
  rating: number | null
}

export type CatalogResponse = {
  products: Product[]
  categories: string[]
  total: number
  source: string
}

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc' | 'rating-desc'

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name-asc', label: 'Name: A to Z' },
  { value: 'rating-desc', label: 'Top rated' },
]

const PREFERRED_CATEGORIES = [
  'Everyday Goods',
  'Vehicles & Gadgets',
  'Explosives & Weapons',
]

export function formatPrice(price: number, currency = 'USD') {
  const options: Intl.NumberFormatOptions = {
    style: 'currency',
    currency,
    maximumFractionDigits: price % 1 === 0 ? 0 : 2,
  }

  try {
    return new Intl.NumberFormat('en-US', options).format(price)
  } catch {
    return new Intl.NumberFormat('en-US', { ...options, currency: 'USD' }).format(price)
  }
}

export function categoriesFor(products: Product[]) {
  return [...new Set(products.map((product) => product.category).filter(Boolean))].sort(
    (a, b) => {
      const aIndex = PREFERRED_CATEGORIES.findIndex(
        (category) => category.toLowerCase() === a.toLowerCase(),
      )
      const bIndex = PREFERRED_CATEGORIES.findIndex(
        (category) => category.toLowerCase() === b.toLowerCase(),
      )
      return (aIndex === -1 ? PREFERRED_CATEGORIES.length : aIndex) -
        (bIndex === -1 ? PREFERRED_CATEGORIES.length : bIndex)
    },
  )
}

export function filterProducts(
  products: Product[],
  options: { query?: string; category?: string; sort?: SortOption } = {},
) {
  const query = options.query?.trim().toLowerCase() ?? ''
  const category = options.category?.trim() ?? ''
  const sort = options.sort ?? 'featured'

  const filtered = products.filter((product) => {
    const normalizedCategory = category.toLowerCase()
    const inCategory =
      !category ||
      normalizedCategory === 'all' ||
      normalizedCategory === 'all products' ||
      product.category.toLowerCase() === normalizedCategory
    const haystack = `${product.name} ${product.description} ${product.category}`.toLowerCase()
    return inCategory && (!query || haystack.includes(query))
  })

  return [...filtered].sort((a, b) => {
    switch (sort) {
      case 'price-asc':
        return a.price - b.price
      case 'price-desc':
        return b.price - a.price
      case 'name-asc':
        return a.name.localeCompare(b.name)
      case 'rating-desc':
        return (b.rating ?? 0) - (a.rating ?? 0)
      default:
        return (
          (b.rating ?? 0) - (a.rating ?? 0) || a.name.localeCompare(b.name)
        )
    }
  })
}

export function imageFor(product: Product) {
  if (product.image_url) return product.image_url

  switch (product.category) {
    case 'Vehicles & Gadgets':
      return '/products/vehicles-gadgets.svg'
    case 'Explosives & Weapons':
      return '/products/explosives-weapons.svg'
    default:
      return '/products/everyday-goods.svg'
  }
}
