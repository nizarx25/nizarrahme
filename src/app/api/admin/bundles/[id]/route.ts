import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { db, isDbAvailable } from '@/lib/db'
import { parseBundleInput } from '@/lib/bundles'
import { audit } from '@/lib/audit'

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth(request)
  if (!auth.authenticated) return NextResponse.json({ error: auth.error }, { status: 401 })
  if (!isDbAvailable()) return NextResponse.json({ error: 'Database not available' }, { status: 503 })
  const { id } = await params
  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }
  const parsed = parseBundleInput(body, true)
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })
  try {
    const existing = await db.bundle.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Bundle not found' }, { status: 404 })
    const updated = await db.bundle.update({ where: { id }, data: parsed.data as never })
    await audit(request, {
      event: 'bundle_edit',
      email: auth.email,
      detail: `update:${updated.name}`,
    })
    return NextResponse.json({ bundle: updated })
  } catch (error) {
    console.error('Error updating bundle:', error)
    return NextResponse.json({ error: 'Failed to update bundle' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth(request)
  if (!auth.authenticated) return NextResponse.json({ error: auth.error }, { status: 401 })
  if (!isDbAvailable()) return NextResponse.json({ error: 'Database not available' }, { status: 503 })
  const { id } = await params
  try {
    await db.bundle.deleteMany({ where: { id } })
    await audit(request, { event: 'bundle_edit', email: auth.email, detail: `delete:${id}` })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Error deleting bundle:', error)
    return NextResponse.json({ error: 'Failed to delete bundle' }, { status: 500 })
  }
}
