import { db, isDbAvailable } from '@/lib/db'
import { toPublicDomain, type PublicDomain } from '@/lib/domain'
import { fallbackDomains } from '@/lib/fallback-data'

export async function listPublicDomains(): Promise<PublicDomain[]> {
  if (isDbAvailable()) {
    try {
      const rows = await db.domain.findMany({
        where: { status: 'Available', legalReviewRequired: false },
        orderBy: [{ featured: 'desc' }, { name: 'asc' }],
      })
      if (rows.length > 0) return rows.map((r) => toPublicDomain(r as unknown as Record<string, unknown>))
    } catch {
      // fall through
    }
  }
  return fallbackDomains
    .filter((d) => d.status === 'Available' && !d.legalReviewRequired)
    .map((d) => toPublicDomain(d as unknown as Record<string, unknown>))
}

export function shownPrice(d: PublicDomain): number | null {
  if (d.wholesale && d.wholesalePrice) return d.wholesalePrice
  return d.showPrice && d.price ? d.price : null
}
