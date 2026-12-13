import { apiRequest } from './http'

export type OrderCustomer = {
  name: string
  email: string
}

export type ShippingAddress = {
  address: string
  city: string
  postal_code: string
  country: string
}

export type OrderItemInput = {
  product_id: string
  quantity: number
}

export type CreateOrderInput = {
  items: OrderItemInput[]
  customer: OrderCustomer
  shipping: ShippingAddress
}

export type OrderItem = {
  product_id: string
  name: string
  unit_price: number
  quantity: number
  line_total: number
  currency: string
}

export type Order = {
  id: number
  number: string
  status: string
  customer: OrderCustomer
  shipping: ShippingAddress
  items: OrderItem[]
  subtotal: number
  total: number
  currency: string
  placed_at: number
}

export type OrderListResponse = {
  orders: Order[]
  total: number
}

export function createOrder(input: CreateOrderInput) {
  return apiRequest<Order>('/api/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function fetchOrders(signal?: AbortSignal) {
  return apiRequest<OrderListResponse>('/api/orders', {}, signal)
}

export function fetchOrder(id: string, signal?: AbortSignal) {
  return apiRequest<Order>(`/api/orders/${encodeURIComponent(id)}`, {}, signal)
}

export function formatOrderDate(placedAt: number) {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(placedAt * 1000))
}

export function orderStatusLabel(status: string) {
  if (!status) return 'Processing'
  return status.charAt(0).toUpperCase() + status.slice(1)
}
