import { isDbAvailable } from '@/lib/db'
import { findBundleBySlug } from '@/lib/bundles'
import { OG_CONTENT_TYPE, OG_SIZE, renderBundleOg } from '@/lib/bundle-og'

export const alt = 'NIZAR RAHME domain bundle share card'
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE
export const revalidate = 300

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  let bundle = null
  if (isDbAvailable()) {
    try {
      const found = await findBundleBySlug(slug)
      if (found && found.domains.length > 0) bundle = found
    } catch {
      // Fall through to the generic card rather than failing the image request.
    }
  }

  return renderBundleOg(bundle)
}
