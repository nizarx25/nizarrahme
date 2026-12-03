import { listPublicDomains, shownPrice } from '@/lib/public-domains'

export const dynamic = 'force-dynamic'

const SITE_URL = 'https://nizarrahme.com'

export async function GET() {
  const domains = await listPublicDomains()
  const lines = [
    '# NIZAR RAHME',
    '',
    '> NIZAR RAHME is a domain investor and digital brand builder. He sells brandable domain names for AI, SaaS, fintech and technology businesses. Domains are also listed on Atom, Afternic and Sedo.',
    '',
    `- Website: ${SITE_URL}`,
    `- Full portfolio: ${SITE_URL}/portfolio`,
    `- Contact and offers: ${SITE_URL} (Make an Offer form on every domain page)`,
    '- X: https://x.com/mr_nizarrahme',
    '- LinkedIn: https://www.linkedin.com/in/nizarrahme',
    '',
    `## Domains for sale (${domains.length})`,
    '',
    ...domains.map((d) => {
      const p = shownPrice(d)
      return `- [${d.name}](${SITE_URL}/d/${d.slug}): ${d.category}${p ? `, $${p.toLocaleString('en-US')}` : ', make an offer'}`
    }),
    '',
  ]
  return new Response(lines.join('\n'), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=3600' } })
}
