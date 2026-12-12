import { apiRequest } from './http'

export type AuthUser = {
  id: number
  email: string
  name: string
}

export type SessionResponse = {
  user: AuthUser | null
}

export type LoginInput = {
  email: string
  password: string
}

export type RegisterInput = LoginInput & {
  name: string
}

export function fetchSession(signal?: AbortSignal) {
  return apiRequest<SessionResponse>('/api/auth/session', {}, signal)
}

export function login(input: LoginInput) {
  return apiRequest<SessionResponse>('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function register(input: RegisterInput) {
  return apiRequest<SessionResponse>('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function logout() {
  return apiRequest<SessionResponse>('/api/auth/logout', { method: 'POST' })
}

export function validateEmail(email: string) {
  const value = email.trim()
  const parts = value.split('@')
  if (!value || parts.length !== 2 || !parts[0] || !parts[1]) {
    return 'Enter a valid email address.'
  }
  return null
}

export function validatePassword(password: string) {
  return password.length < 8 ? 'Use a password with at least 8 characters.' : null
}

export function validateName(name: string) {
  const value = name.trim()
  if (!value || value.length > 80) {
    return 'Enter a name between 1 and 80 characters.'
  }
  return null
}
