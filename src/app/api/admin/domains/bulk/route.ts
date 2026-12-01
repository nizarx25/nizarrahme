import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAuth } from '@/lib/auth'

const STATUSES = ['Available', 'Negotiating', 'Sold']

/** Apply the same change to many domains. Only the fields sent are changed. */
export async function POST(request: NextRequest) {
  const auth = await requireAuth(request)
  if (!auth.authenticated) return NextResponse.json({ error: auth.error }, { status: 401 })

  let body: { ids?: unknown; patch?: Record<string, unknown> }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }
  const ids = Array.isArray(body.ids) ? body.ids.filter((v): v is string => typeof v === 'string') : []
  if (ids.length === 0) return NextResponse.json({ error: 'No domains selected' }, { status: 400 })
  if (ids.length > 1000) return NextResponse.json({ error: 'Too many domains at once' }, { status: 400 })
  const p = body.patch ?? {}
  const data: Record<string, unknown> = {}

  const intOrNull = (v: unknown, label: string): number | null | { error: string } => {
    if (v === null || v === '') return null
    const n = Number(v)
    if (!Number.isFinite(n) || n < 0) return { error: `${label} must be a positive number` }
    return Math.round(n)
  }
  for (const key of ['price', 'wholesalePrice', 'originalPrice'] as const) {
    if (p[key] !== undefined) {
      const r = intOrNull(p[key], key)
      if (r !== null && typeof r === 'object') return NextResponse.json({ error: r.error }, { status: 400 })
      data[key] = r
    }
  }
  for (const key of ['showPrice', 'featured', 'wholesale'] as const) {
    if (p[key] !== undefined) {
      if (typeof p[key] !== 'boolean') return NextResponse.json({ error: `${key} must be true or false` }, { status: 400 })
      data[key] = p[key]
    }
  }
  if (p.status !== undefined) {
    if (typeof p.status !== 'string' || !STATUSES.includes(p.status)) return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    data.status = p.status
  }
  if (p.category !== undefined) {
    const c = typeof p.category === 'string' ? p.category.trim() : ''
    if (!c || c.length > 60) return NextResponse.json({ error: 'Invalid category' }, { status: 400 })
    data.category = c
  }
  if (Object.keys(data).length === 0) return NextResponse.json({ error: 'Nothing to change' }, { status: 400 })

  try {
    const res = await db.domain.updateMany({ where: { id: { in: ids } }, data })
    // Turning wholesale on without a wholesale price: use the default 99 for domains that have none.
    if (data.wholesale === true && data.wholesalePrice === undefined) {
      await db.domain.updateMany({ where: { id: { in: ids }, wholesalePrice: null }, data: { wholesalePrice: 99 } })
    }
    return NextResponse.json({ updated: res.count })
  } catch (error) {
    console.error('Bulk edit failed:', error)
    return NextResponse.json({ error: 'Bulk edit failed' }, { status: 500 })
  }
}
