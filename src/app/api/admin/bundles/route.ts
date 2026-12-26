import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { db, isDbAvailable } from '@/lib/db'
import { loadBundles, parseBundleInput } from '@/lib/bundles'
import { audit } from '@/lib/audit'

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request)
  if (!auth.authenticated) return NextResponse.json({ error: auth.error }, { status: 401 })
  if (!isDbAvailable()) return NextResponse.json({ error: 'Database not available' }, { status: 503 })
  try {
    return NextResponse.json({ bundles: await loadBundles({ onlyActive: false }) })
  } catch (error) {
    console.error('Error loading bundles:', error)
    return NextResponse.json({ error: 'Failed to load bundles' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request)
  if (!auth.authenticated) return NextResponse.json({ error: auth.error }, { status: 401 })
  if (!isDbAvailable()) return NextResponse.json({ error: 'Database not available' }, { status: 503 })
  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }
  const parsed = parseBundleInput(body, false)
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })
  try {
    const created = await db.bundle.create({ data: parsed.data as never })
    await audit(request, {
      event: 'bundle_edit',
      email: auth.email,
      detail: `create:${created.name}`,
    })
    return NextResponse.json({ bundle: created }, { status: 201 })
  } catch (error) {
    console.error('Error creating bundle:', error)
    return NextResponse.json({ error: 'Failed to create bundle' }, { status: 500 })
  }
}
