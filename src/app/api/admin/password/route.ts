import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { hashPassword, requireAuth, sessionCookieOptions } from '@/lib/auth'
import { db, isDbAvailable } from '@/lib/db'
import { setAdminPassword } from '@/lib/admin-store'
import { revokeAllSessionsForEmail } from '@/lib/session-store'
import { audit } from '@/lib/audit'

/**
 * Change the signed-in admin's password.
 *
 * Changing the password bumps the admin's session version and deletes every
 * session row for the account, so any other open session — and this request's
 * own cookie — stops working immediately.
 *
 * Passwords are never written to the audit log; only the event and outcome are.
 */
const schema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(12, 'New password must be at least 12 characters'),
})

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request)
  if (!auth.authenticated || !auth.email) {
    return NextResponse.json({ error: auth.error ?? 'Unauthorized' }, { status: 401 })
  }
  if (!isDbAvailable()) {
    return NextResponse.json({ error: 'Database not available in this environment' }, { status: 503 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.issues },
      { status: 400 },
    )
  }

  const { currentPassword, newPassword } = parsed.data

  const user = await db.adminUser.findUnique({ where: { email: auth.email } })
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const currentOk = user.password.startsWith('$2')
    ? await bcrypt.compare(currentPassword, user.password)
    : false

  if (!currentOk) {
    await audit(request, {
      event: 'password_change',
      outcome: 'failure',
      email: auth.email,
      detail: 'wrong_current_password',
    })
    return NextResponse.json({ error: 'Current password is incorrect' }, { status: 401 })
  }

  if (currentPassword === newPassword) {
    return NextResponse.json(
      { error: 'New password must be different from the current one' },
      { status: 400 },
    )
  }

  const hashed = await hashPassword(newPassword)
  await setAdminPassword(user.id, hashed)
  const revoked = await revokeAllSessionsForEmail(user.email)

  await audit(request, {
    event: 'password_change',
    outcome: 'success',
    email: user.email,
    detail: `sessions_revoked:${revoked}`,
  })

  // This request's own cookie is dead too — clear it.
  const cookie = sessionCookieOptions()
  const response = NextResponse.json({ success: true, sessionsRevoked: revoked })
  response.cookies.set(cookie.name, '', { ...cookie.options, maxAge: 0 })
  return response
}
