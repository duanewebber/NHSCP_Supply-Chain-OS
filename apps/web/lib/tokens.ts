/**
 * Magic token utilities.
 * Tokens are 64-char hex strings generated with crypto.randomBytes(32).
 * Single-use, hard-expire at expiresAt.
 */
import { randomBytes } from 'crypto'

/** Generate a cryptographically secure magic token. */
export function generateToken(): string {
  return randomBytes(32).toString('hex')
}

/** Returns true if the token's expiry time has passed. */
export function isTokenExpired(expiresAt: Date): boolean {
  return expiresAt <= new Date()
}

/** Returns true if the token can still be used (not used, not expired). */
export function isTokenValid(token: { used: boolean; expiresAt: Date }): boolean {
  return !token.used && !isTokenExpired(token.expiresAt)
}

/**
 * Returns the expiry Date for an ORDER token.
 * Token expires when the demand window closes.
 */
export function tokenExpiresAt(windowClosesAt: Date): Date {
  return new Date(windowClosesAt.getTime())
}

/**
 * Returns the expiry Date for a POD token.
 * POD tokens valid for 30 days from dispatch.
 */
export function podTokenExpiresAt(): Date {
  return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
}
