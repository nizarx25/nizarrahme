/**
 * Postgres-backed session store (Prisma `AdminSession`).
 *
 * Sliding expiry: each successful lookup extends the session.
 *
 * Every lookup re-checks the admin's current password-hash fingerprint and
 * session version, so changing the password — from the admin API or directly
 * in the database — invalidates every session issued before the change.
 */
import { createHash } from 'crypto'
import { db } from './db'

export const TOKEN_TTL_MS = 24 * 60 * 60 * 1000 // 24 hours

export type SessionPayload = {
  email: string
  role: string
  createdAt: number
}

/**
 * One-way fingerprint of a stored password hash.
 * Only the fingerprint is kept on the session row; the hash itself never is.
 */
export function passwordFingerprint(storedHash: string): string {
  return createHash('sha256').update(`admin-session-v1:${storedHash}`).digest('hex').slice(0, 40)
}

export async function storeSession(
  token: string,
  payload: {
    email: string
    role: string
    sessionVersion: number
    passwordFingerprint: string
    ip?: string
    userAgent?: string
  },
): Promise<void> {
  const now = Date.now()
  await db.adminSession.create({
    data: {
      token,
      email: payload.email,
      role: payload.role,
      sessionVersion: payload.sessionVersion,
      pwdFingerprint: payload.passwordFingerprint,
      ip: payload.ip ? payload.ip.slice(0, 64) : null,
      userAgent: payload.userAgent ? payload.userAgent.slice(0, 300) : null,
      createdAt: new Date(now),
      expiresAt: new Date(now + TOKEN_TTL_MS),
    },
  })
  // Opportunistic cleanup of expired sessions
  await db.adminSession.deleteMany({ where: { expiresAt: { lt: new Date(now) } } }).catch(() => {})
}

export async function readSession(token: string): Promise<SessionPayload | null> {
  const row = await db.adminSession.findUnique({ where: { token } })
  if (!row) return null

  if (row.expiresAt.getTime() < Date.now()) {
    await db.adminSession.deleteMany({ where: { token } }).catch(() => {})
    return null
  }

  // Sessions issued before this check existed, or before a password change,
  // no longer match and are rejected; the admin simply signs in again.
  const admin = await db.adminUser.findUnique({ where: { email: row.email } })
  const stillValid =
    !!admin &&
    !!row.pwdFingerprint &&
    row.pwdFingerprint === passwordFingerprint(admin.password) &&
    row.sessionVersion === admin.sessionVersion

  if (!stillValid) {
    await db.adminSession.deleteMany({ where: { token } }).catch(() => {})
    return null
  }

  await db.adminSession.update({
    where: { token },
    data: { expiresAt: new Date(Date.now() + TOKEN_TTL_MS) },
  })
  return { email: row.email, role: row.role, createdAt: row.createdAt.getTime() }
}

export async function revokeSession(token: string): Promise<void> {
  await db.adminSession.deleteMany({ where: { token } })
}

/** Drop every session for an admin — used on password change. */
export async function revokeAllSessionsForEmail(email: string): Promise<number> {
  const result = await db.adminSession.deleteMany({ where: { email: email.trim().toLowerCase() } })
  return result.count
}
