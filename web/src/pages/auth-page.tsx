import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LockKeyhole, LogIn, Mail, ShieldCheck, UserPlus, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/lib/auth-context'
import { validateEmail, validateName, validatePassword } from '@/lib/auth'

type AuthMode = 'login' | 'register'

export function AuthPage({ mode }: { mode: AuthMode }) {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isRegistering = mode === 'register'
  const next = new URLSearchParams(location.search).get('next')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const validationError =
      validateEmail(email) ??
      validatePassword(password) ??
      (isRegistering ? validateName(name) : null)
    if (validationError) {
      setError(validationError)
      return
    }

    setIsSubmitting(true)
    try {
      if (isRegistering) {
        await register({ name: name.trim(), email: email.trim(), password })
      } else {
        await login({ email: email.trim(), password })
      }
      const destination = next?.startsWith('/') && !next.startsWith('//') ? next : '/'
      navigate(destination, { replace: true })
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Could not complete that request.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_18%_10%,rgba(249,115,22,0.13),transparent_32%),radial-gradient(circle_at_88%_90%,rgba(249,115,22,0.08),transparent_30%)]" />
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-8">
        <section>
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-orange-700 uppercase">
            <ShieldCheck className="size-4" aria-hidden="true" />
            ACME account
          </p>
          <h1 className="mt-5 max-w-md text-4xl font-semibold tracking-[-0.04em] text-balance text-stone-950 sm:text-5xl">
            {isRegistering ? 'A simpler way to shop with ACME.' : 'Welcome back to ACME.'}
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-stone-600">
            {isRegistering
              ? 'Create your account to keep your details handy and make every visit to the catalog feel familiar.'
              : 'Sign in to continue browsing the ACME catalog with your account.'}
          </p>
          <ul className="mt-8 space-y-3 text-sm text-stone-600">
            <li className="flex items-center gap-3">
              <span className="grid size-8 place-items-center rounded-full bg-orange-50 text-orange-700">
                <LockKeyhole className="size-4" aria-hidden="true" />
              </span>
              Passwords are stored as Argon2 hashes, never as plain text.
            </li>
            <li className="flex items-center gap-3">
              <span className="grid size-8 place-items-center rounded-full bg-orange-50 text-orange-700">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </span>
              Your account is protected by a private server-side session.
            </li>
          </ul>
        </section>

        <Card className="mx-auto w-full max-w-md rounded-3xl border border-stone-200/80 bg-white/90 p-2 shadow-xl shadow-stone-900/5 backdrop-blur">
          <CardHeader className="px-6 pt-6">
            <CardTitle className="text-2xl font-semibold tracking-tight text-stone-950">
              {isRegistering ? 'Create an account' : 'Sign in'}
            </CardTitle>
            <CardDescription>
              {isRegistering
                ? 'It only takes a moment to get started.'
                : 'Use the email address and password for your ACME account.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            <form className="space-y-5" onSubmit={handleSubmit}>
              {isRegistering && (
                <div className="space-y-2">
                  <label htmlFor="auth-name" className="text-sm font-medium text-stone-800">
                    Name
                  </label>
                  <div className="relative">
                    <UserRound
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400"
                      aria-hidden="true"
                    />
                    <Input
                      id="auth-name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      autoComplete="name"
                      placeholder="Ferris Mueller"
                      className="h-11 rounded-xl border-stone-200 bg-white pr-3 pl-10"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="auth-email" className="text-sm font-medium text-stone-800">
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    placeholder="you@example.com"
                    className="h-11 rounded-xl border-stone-200 bg-white pr-3 pl-10"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="auth-password" className="text-sm font-medium text-stone-800">
                  Password
                </label>
                <div className="relative">
                  <LockKeyhole
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="auth-password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={isRegistering ? 'new-password' : 'current-password'}
                    placeholder={isRegistering ? 'At least 8 characters' : 'Your password'}
                    className="h-11 rounded-xl border-stone-200 bg-white pr-3 pl-10"
                    required
                  />
                </div>
              </div>

              {error && (
                <p
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  role="alert"
                >
                  {error}
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                className="h-11 w-full rounded-xl"
                disabled={isSubmitting}
              >
                {isRegistering ? (
                  <UserPlus className="size-4" aria-hidden="true" />
                ) : (
                  <LogIn className="size-4" aria-hidden="true" />
                )}
                {isSubmitting
                  ? isRegistering
                    ? 'Creating account…'
                    : 'Signing in…'
                  : isRegistering
                    ? 'Create account'
                    : 'Sign in'}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-stone-500">
              {isRegistering ? 'Already have an account?' : 'New to ACME?'}{' '}
              <Link
                to={isRegistering ? '/login' : '/register'}
                className="font-medium text-orange-700 underline-offset-4 hover:underline"
              >
                {isRegistering ? 'Sign in' : 'Create one'}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
