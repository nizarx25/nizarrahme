import { NextResponse } from 'next/server'
import { loadBundles } from '@/lib/bundles'

export const dynamic = 'force-dynamic'

/** Active bundles for the home page banner. Bundles with no live domains are hidden. */
export async function GET() {
  try {
    const bundles = await loadBundles({ onlyActive: true })
    return NextResponse.json({
      bundles: bundles
        .filter((b) => b.domains.length > 0)
        .map((b) => ({
          id: b.id,
          name: b.name,
          description: b.description,
          price: b.price,
          originalPrice: b.originalPrice,
          domains: b.domains.map((d) => ({ name: d.name, slug: d.slug, extension: d.extension })),
        })),
    })
  } catch {
    return NextResponse.json({ bundles: [] })
  }
}
