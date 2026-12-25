import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Globe, Layers } from 'lucide-react'
import { isDbAvailable } from '@/lib/db'
import { findBundleBySlug, type BundleDTO } from '@/lib/bundles'
import {
  SITE_URL,
  bundleContentsLine,
  bundleOfferLabel,
  bundlePath,
  bundleShareDescription,
  bundleShareText,
  bundleShareTitle,
  formatUsd,
} from '@/lib/bundle-share'
import { BundleActions } from './bundle-actions'

// Bundles are edited in the admin, so keep the page fresh without hammering the DB.
export const revalidate = 300

async function fetchBundle(slug: string): Promise<BundleDTO | null> {
  if (!isDbAvailable()) return null
  try {
    const bundle = await findBundleBySlug(slug)
    if (!bundle || bundle.domains.length === 0) return null
    return bundle
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const bundle = await fetchBundle(slug)
  if (!bundle) {
    return { title: 'Bundle not found', robots: { index: false, follow: false } }
  }

  const title = bundleShareTitle(bundle)
  const description = bundleShareDescription(bundle)
  const path = bundlePath(bundle.name)

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: 'website',
      siteName: 'NIZAR RAHME',
      locale: 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  }
}

export default async function BundlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const bundle = await fetchBundle(slug)
  if (!bundle) notFound()

  const path = bundlePath(bundle.name)
  const save = bundle.originalPrice && bundle.originalPrice > bundle.price ? bundle.originalPrice - bundle.price : 0

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: bundle.name,
    description: bundle.description || `${bundle.name}, a curated domain bundle from NIZAR RAHME.`,
    category: 'Domain names',
    url: `${SITE_URL}${path}`,
    brand: { '@type': 'Person', name: 'NIZAR RAHME', url: SITE_URL },
    offers: {
      '@type': 'Offer',
      price: bundle.price,
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: `${SITE_URL}${path}`,
      seller: { '@type': 'Person', name: 'NIZAR RAHME' },
    },
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0a3022]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />

      <header className="sticky top-0 z-50 bg-[#0a3022]/80 backdrop-blur-md surface-border-b">
        <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center gap-2.5 group" aria-label="Back to NIZAR RAHME home">
              <span className="font-display text-xl font-bold tracking-tight text-teal">NR</span>
              <span className="hidden sm:inline text-sm font-medium text-[#d4e3d9] tracking-wide group-hover:text-white transition-colors">
                NIZAR RAHME
              </span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-[10px] border border-surface-border px-3 py-1.5 text-sm text-[#d4e3d9] transition-colors hover:bg-elevated"
            >
              <Globe className="size-4" /> Browse all domains
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
        <span className="inline-flex items-center gap-2 rounded-full bg-[#ffd83a]/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#ffd83a]">
          <Layers className="size-3.5" /> Domain bundle
        </span>

        <h1 className="mt-4 font-display text-3xl sm:text-5xl font-bold leading-tight text-[#f6f0de]">{bundle.name}</h1>
        {bundle.description && (
          <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-[#a9c4b4]">{bundle.description}</p>
        )}

        <div className="mt-8 rounded-2xl border border-surface-border bg-surface/70 p-5 sm:p-6">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <span className="font-display text-4xl sm:text-5xl font-bold leading-none text-[#ffd83a]">
              {formatUsd(bundle.price)}
            </span>
            {save > 0 && (
              <>
                <span className="text-base text-[#a9c4b4] line-through">{formatUsd(bundle.originalPrice as number)}</span>
                <span className="rounded-md bg-[#ffd83a] px-2 py-0.5 text-xs font-bold text-[#0a3022]">
                  SAVE {formatUsd(save)}
                </span>
              </>
            )}
          </div>
          <p className="mt-3 text-sm text-[#a9c4b4]">{bundleContentsLine(bundle)}</p>

          <BundleActions
            title={bundleShareTitle(bundle)}
            text={bundleShareText(bundle)}
            path={path}
            offerLabel={bundleOfferLabel(bundle)}
          />
        </div>

        <section className="mt-10" aria-labelledby="bundle-domains">
          <h2 id="bundle-domains" className="font-display text-lg font-semibold text-[#f6f0de]">
            What&apos;s included
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {bundle.domains.map((domain) => (
              <li key={domain.id}>
                <Link
                  href={`/d/${domain.slug}`}
                  className="inline-flex items-center rounded-full border border-surface-border bg-elevated/60 px-3 py-1.5 text-sm text-[#f6f0de] transition-colors hover:border-[#ffd83a]/60 hover:text-[#ffd83a]"
                >
                  {domain.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-surface-border">
        <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-[#a9c4b4]">
          <span>© {new Date().getFullYear()} NIZAR RAHME</span>
          <a href={SITE_URL} className="transition-colors hover:text-[#ffd83a]">
            nizarrahme.com
          </a>
        </div>
      </footer>
    </div>
  )
}
