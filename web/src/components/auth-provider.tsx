import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  fetchSession,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
  type AuthUser,
  type LoginInput,
  type RegisterInput,
} from '@/lib/auth'
import { AuthContext, type AuthContextValue } from '@/lib/auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()

    fetchSession(controller.signal)
      .then((session) => setUser(session.user))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setUser(null)
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })

    return () => controller.abort()
  }, [])

  const login = useCallback(async (input: LoginInput) => {
    const session = await loginRequest(input)
    if (!session.user) throw new Error('The session did not return a user.')
    setUser(session.user)
    return session.user
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    const session = await registerRequest(input)
    if (!session.user) throw new Error('The session did not return a user.')
    setUser(session.user)
    return session.user
  }, [])

  const logout = useCallback(async () => {
    await logoutRequest()
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, isLoading, login, register, logout }),
    [user, isLoading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
