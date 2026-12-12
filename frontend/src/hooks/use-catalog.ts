import { useQuery } from '@tanstack/react-query'

import {
  fetchCategories,
  fetchProduct,
  fetchProducts,
  type ProductFilters,
} from '@/lib/api'

export const catalogKeys = {
  products: (filters: ProductFilters) => ['products', filters] as const,
  product: (slug: string) => ['product', slug] as const,
  categories: ['categories'] as const,
}

export function useProducts(filters: ProductFilters, enabled = true) {
  return useQuery({
    queryKey: catalogKeys.products(filters),
    queryFn: ({ signal }) => fetchProducts(filters, signal),
    enabled,
    staleTime: 30_000,
  })
}

export function useProduct(slug: string) {
  return useQuery({
    queryKey: catalogKeys.product(slug),
    queryFn: ({ signal }) => fetchProduct(slug, signal),
    enabled: Boolean(slug),
    staleTime: 30_000,
  })
}

export function useCategories() {
  return useQuery({
    queryKey: catalogKeys.categories,
    queryFn: ({ signal }) => fetchCategories(signal),
    staleTime: 60_000,
  })
}
