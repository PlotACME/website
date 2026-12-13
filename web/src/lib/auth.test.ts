import { describe, expect, it } from 'vitest'
import { validateEmail, validateName, validatePassword } from './auth'

describe('authentication form helpers', () => {
  it('accepts well formed email addresses', () => {
    expect(validateEmail('ferris@example.com')).toBeNull()
    expect(validateEmail(' ferris@example.com ')).toBeNull()
  })

  it('rejects malformed email addresses', () => {
    expect(validateEmail('')).not.toBeNull()
    expect(validateEmail('ferris')).not.toBeNull()
    expect(validateEmail('ferris@@example.com')).not.toBeNull()
  })

  it('requires passwords of at least eight characters', () => {
    expect(validatePassword('hunter42')).toBeNull()
    expect(validatePassword('short')).toBe('Use a password with at least 8 characters.')
  })

  it('requires a name', () => {
    expect(validateName('Ferris Mueller')).toBeNull()
    expect(validateName('   ')).not.toBeNull()
  })
})
