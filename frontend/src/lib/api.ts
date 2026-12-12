export type Product = {
  id: number
  slug: string
  name: string
  description: string
  category: string
  categorySlug: string
  priceCents: number
  currency: string
  rating: number
  reviewCount: number
  stock: number
  featured: boolean
  badge: string | null
  features: string[]
}

export type Category = {
  slug: string
  name: string
  description: string
  count: number
}

export type ProductListResponse = {
  products: Product[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export type ProductFilters = {
  q?: string
  category?: string
  minPrice?: number
  maxPrice?: number
  sort?: string
  page?: number
  pageSize?: number
}

const priceFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export function formatPrice(cents: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(cents / 100)
}

export function formatWholePrice(cents: number) {
  return priceFormatter.format(cents / 100)
}

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok) {
    let message = `Request failed with status ${response.status}`
    try {
      const body = (await response.json()) as { error?: string }
      if (body.error) message = body.error
    } catch {
      // The response was not JSON; keep the status message.
    }
    throw new Error(message)
  }
  return (await response.json()) as T
}

export function fetchProducts(filters: ProductFilters, signal?: AbortSignal) {
  const params = new URLSearchParams()
  if (filters.q) params.set('q', filters.q)
  if (filters.category) params.set('category', filters.category)
  if (filters.minPrice != null) params.set('minPrice', String(filters.minPrice))
  if (filters.maxPrice != null) params.set('maxPrice', String(filters.maxPrice))
  if (filters.sort) params.set('sort', filters.sort)
  if (filters.page) params.set('page', String(filters.page))
  if (filters.pageSize) params.set('pageSize', String(filters.pageSize))
  const query = params.toString()
  return request<ProductListResponse>(`/api/products${query ? `?${query}` : ''}`, signal)
}

export function fetchProduct(slug: string, signal?: AbortSignal) {
  return request<Product>(`/api/products/${encodeURIComponent(slug)}`, signal)
}

export function fetchCategories(signal?: AbortSignal) {
  return request<Category[]>('/api/categories', signal)
}
