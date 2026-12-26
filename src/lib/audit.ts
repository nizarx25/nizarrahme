/**
 * Admin audit log.
 *
 * Records what happened on the admin surface: when, from which IP, with what
 * result. Entries outlive sessions, because the session rows are deleted on
 * logout and the audit trail must not be.
 *
 * SECURITY: never pass a password, password hash, token or session id into
 * `detail`. This table is readable by admins and is meant to be safe to read.
 */
import { NextRequest } from 'next/server'
import { db, isDbAvailable } from './db'

export type AuditEvent =
  | 'login'
  | 'logout'
  | 'password_change'
  | 'domain_edit'
  | 'domain_delete'
  | 'bundle_edit'
  | 'inquiry_edit'

export type AuditOutcome = 'success' | 'failure' | 'blocked'

/** Best-effort client IP. Behind Vercel the first x-forwarded-for entry is the client. */
export function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  const first = forwarded?.split(',')[0]?.trim()
  const raw =
    first ||
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  return raw.replace(/^\[|\]$/g, '').slice(0, 64) || 'unknown'
}

export function clientUserAgent(request: NextRequest): string {
  return (request.headers.get('user-agent') || '').slice(0, 300)
}

export async function audit(
  request: NextRequest,
  entry: {
    event: AuditEvent
    outcome?: AuditOutcome
    email?: string | null
    detail?: string | null
  },
): Promise<void> {
  if (!isDbAvailable()) return
  try {
    await db.adminAuditLog.create({
      data: {
        event: entry.event,
        outcome: entry.outcome ?? 'success',
        email: entry.email ? entry.email.trim().toLowerCase().slice(0, 200) : null,
        ip: clientIp(request),
        userAgent: clientUserAgent(request),
        detail: entry.detail ? entry.detail.slice(0, 300) : null,
      },
    })
  } catch (error) {
    // Auditing must never break the request it records.
    console.error('[audit] failed to write entry:', error)
  }
}
