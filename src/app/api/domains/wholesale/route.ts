import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { toPublicDomain } from '@/lib/domain'

export const dynamic = 'force-dynamic'

/** Domains flagged "wholesale" in the admin. Empty list means the page keeps its built-in fallback. */
export async function GET() {
  try {
    const rows = await db.domain.findMany({
      where: { wholesale: true, status: 'Available', legalReviewRequired: false },
      orderBy: { createdAt: 'desc' },
      take: 60,
    })
    return NextResponse.json({
      domains: rows.map((d) => toPublicDomain(d as unknown as Record<string, unknown>)),
    })
  } catch {
    return NextResponse.json({ domains: [] })
  }
}
