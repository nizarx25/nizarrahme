// Client-safe helpers for bundle share links and share copy.
// No Prisma / DB imports here: the home banner, the bundle page and the
// opengraph-image route all build their text from the same functions so the
// price and the domain list always match the live data.

export const SITE_URL = 'https://nizarrahme.com'

/** The shape every caller has: a BundleDTO, or the /api/bundles payload. */
export type ShareableBundle = {
  name: string
  description: string
  price: number
  originalPrice: number | null
  domains: { name: string; extension: string }[]
}

export function formatUsd(value: number): string {
  return '$' + Math.round(value).toLocaleString('en-US')
}

/** URL segment for a bundle, derived from its name so admins never set one. */
export function bundleSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'bundle'
}

/** Root-relative share path for a bundle. */
export function bundlePath(name: string): string {
  return `/bundles/${bundleSlug(name)}`
}

export function bundleExtensionList(bundle: ShareableBundle): string[] {
  return Array.from(new Set(bundle.domains.map((d) => d.extension).filter(Boolean)))
}

/** "15 domains — .com, .io, .ai and 12 more" */
export function bundleContentsLine(bundle: ShareableBundle): string {
  const count = bundle.domains.length
  const extensions = bundleExtensionList(bundle)
  const label = `${count} domain${count === 1 ? '' : 's'}`
  if (extensions.length === 0) return label
  const shown = extensions.slice(0, 3).join(', ')
  const rest = extensions.length - 3
  return rest > 0 ? `${label} (${shown} and ${rest} more)` : `${label} (${shown})`
}

/** "Now $11,900" or "Now $11,900 (was $14,900)" */
export function bundlePriceLine(bundle: ShareableBundle): string {
  const current = `Now ${formatUsd(bundle.price)}`
  const was = bundle.originalPrice
  return was && was > bundle.price ? `${current} (was ${formatUsd(was)})` : current
}

/** Headline used for og:title / twitter:title and the native share sheet. */
export function bundleShareTitle(bundle: ShareableBundle): string {
  const count = bundle.domains.length
  return `${bundle.name} — ${count} domain${count === 1 ? '' : 's'} for ${formatUsd(bundle.price)}`
}

/** Prefer a whole first sentence, otherwise cut at a word boundary. */
function firstSentence(text: string, max: number): string {
  if (text.length <= max) return text
  const end = text.search(/[.!?](\s|$)/)
  if (end >= 55 && end <= max) return text.slice(0, end + 1)
  return trimToWords(text, max)
}

/** Cut at a word boundary so preview text never stops mid-word. */
function trimToWords(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  const kept = (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:—-]+$/, '')
  return `${kept}...`
}

/** Short preview blurb used for og:description / twitter:description. */
export function bundleShareDescription(bundle: ShareableBundle): string {
  const description = (bundle.description || '').replace(/\s+/g, ' ').trim()
  const contents = `${bundleContentsLine(bundle)}.`
  const price = `${bundlePriceLine(bundle)}.`
  if (!description) return `${contents} ${price}`
  return `${firstSentence(description, 150)} ${contents} ${price}`
}

/** Message body used by the share menu and the native share sheet. */
export function bundleShareText(bundle: ShareableBundle): string {
  return `${bundle.name} — ${bundleContentsLine(bundle)}. ${bundlePriceLine(bundle)}.`
}

/** Prefill for the offer form when the visitor comes from a bundle page. */
export function bundleOfferLabel(bundle: ShareableBundle): string {
  const names = bundle.domains.map((d) => d.name).join(', ')
  const label = `Bundle: ${bundle.name} (${names})`
  return label.length > 200 ? `${label.slice(0, 197).trimEnd()}...` : label
}
