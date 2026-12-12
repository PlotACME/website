import type { CatalogResponse, Product } from './catalog'
import { apiRequest } from './http'

export function fetchCatalog(signal?: AbortSignal) {
  return apiRequest<CatalogResponse>('/api/products', {}, signal)
}

export function fetchProduct(id: string, signal?: AbortSignal) {
  return apiRequest<Product>(`/api/products/${encodeURIComponent(id)}`, {}, signal)
}
