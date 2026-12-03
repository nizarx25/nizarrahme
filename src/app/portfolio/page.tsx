import type { Metadata } from 'next'
import { listPublicDomains, shownPrice } from '@/lib/public-domains'

export const dynamic = 'force-dynamic'

const SITE_URL = 'https://nizarrahme.com'

export const metadata: Metadata = {
  title: 'Full domain portfolio | NIZAR RAHME',
  description:
    'Every domain name currently for sale by NIZAR RAHME, domain investor: brandable names for AI, SaaS, fintech and technology businesses, with prices.',
  alternates: { canonical: '/portfolio' },
}

export default async function PortfolioPage() {
  const domains = await listPublicDomains()
  const groups = new Map<string, typeof domains>()
  for (const d of domains) {
    const list = groups.get(d.category) ?? []
    list.push(d)
    groups.set(d.category, list)
  }
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Domain names for sale by NIZAR RAHME',
    numberOfItems: domains.length,
    itemListElement: domains.map((d, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: d.name,
      url: `${SITE_URL}/d/${d.slug}`,
    })),
  }
  return (
    <main className="min-h-screen bg-[#0c3b2a] text-[#f3ecd9] px-6 py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="mx-auto max-w-5xl">
        <a href="/" className="text-sm underline underline-offset-4 text-[#a9c4b4]">NIZAR RAHME</a>
        <h1 className="font-display text-4xl sm:text-5xl mt-4">Domain names for sale by NIZAR RAHME</h1>
        <p className="mt-4 text-[#cfe0d5] max-w-3xl">
          NIZAR RAHME is a domain investor. This is the full list of {domains.length} brandable domain names currently
          available, grouped by category. Open any name for details, or make an offer on the page.
        </p>
        {[...groups.entries()].map(([cat, list]) => (
          <section key={cat} className="mt-10">
            <h2 className="font-display text-2xl text-[#ffd83a]">{cat} domains ({list.length})</h2>
            <ul className="mt-3 grid gap-x-8 gap-y-1 sm:grid-cols-2">
              {list.map((d) => {
                const p = shownPrice(d)
                return (
                  <li key={d.id} className="flex justify-between border-b border-white/10 py-1.5">
                    <a href={`/d/${d.slug}`} className="hover:text-[#ffd83a]">{d.name}</a>
                    <span className="text-[#a9c4b4]">{p ? `$${p.toLocaleString('en-US')}` : 'Make an offer'}</span>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </main>
  )
}
