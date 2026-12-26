import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { db, isDbAvailable } from '@/lib/db'

/**
 * Recent admin audit entries, newest first.
 * The table never holds passwords, hashes or tokens, so rows are safe to read.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request)
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 })
  }
  if (!isDbAvailable()) {
    return NextResponse.json({ error: 'Database not available in this environment' }, { status: 503 })
  }

  const limitParam = request.nextUrl.searchParams.get('limit')
  const limit = Math.min(200, Math.max(1, parseInt(limitParam || '50', 10) || 50))

  try {
    const entries = await db.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    })
    return NextResponse.json({ count: entries.length, entries })
  } catch (error) {
    console.error('Error reading audit log:', error)
    return NextResponse.json({ error: 'Failed to read audit log' }, { status: 500 })
  }
}
