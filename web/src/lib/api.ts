import type { CatalogResponse, Product } from './catalog'

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    signal,
    headers: { accept: 'application/json' },
  })

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`
    try {
      const body = (await response.json()) as { error?: string }
      if (body.error) message = body.error
    } catch {
      // Keep the HTTP status message when the response is not JSON.
    }
    throw new Error(message)
  }

  return (await response.json()) as T
}

export function fetchCatalog(signal?: AbortSignal) {
  return request<CatalogResponse>('/api/products', signal)
}

export function fetchProduct(id: string, signal?: AbortSignal) {
  return request<Product>(`/api/products/${encodeURIComponent(id)}`, signal)
}
