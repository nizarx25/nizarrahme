import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { requireAuth, hashPassword, legacyHash } from '@/lib/auth'
import { findAdminByEmail, updateAdminPassword } from '@/lib/admin-store'
import { redisRateLimit } from '@/lib/redis-rate-limiter'
import { db, isDbAvailable } from '@/lib/db'

const MIN_LENGTH = 12

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request)
  if (!auth.authenticated || !auth.email) {
    return NextResponse.json({ error: auth.error ?? 'Unauthorized' }, { status: 401 })
  }
  if (!isDbAvailable()) {
    return NextResponse.json({ error: 'Database not available' }, { status: 503 })
  }

  const rate = await redisRateLimit(`admin-password:${auth.email}`, 5, 15 * 60 * 1000)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Please try again later.', resetIn: rate.resetIn },
      { status: 429 },
    )
  }

  let body: { currentPassword?: unknown; newPassword?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : ''
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''

  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: 'Current and new password are required' }, { status: 400 })
  }
  if (newPassword.length < MIN_LENGTH) {
    return NextResponse.json(
      { error: `New password must be at least ${MIN_LENGTH} characters` },
      { status: 400 },
    )
  }
  if (newPassword === currentPassword) {
    return NextResponse.json({ error: 'New password must be different from the current one' }, { status: 400 })
  }

  const user = await findAdminByEmail(auth.email)
  if (!user) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 })
  }
  const ok = user.password.startsWith('$2')
    ? await bcrypt.compare(currentPassword, user.password)
    : user.password === legacyHash(currentPassword)
  if (!ok) {
    return NextResponse.json({ error: 'Current password is incorrect' }, { status: 403 })
  }

  await updateAdminPassword(user.id, await hashPassword(newPassword))

  // Sign out every other session for this account; keep the one making the change.
  const revoked = await db.adminSession
    .deleteMany({ where: { email: user.email, NOT: { token: auth.token ?? '' } } })
    .catch(() => ({ count: 0 }))

  return NextResponse.json({ success: true, otherSessionsSignedOut: revoked.count })
}
