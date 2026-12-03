import type { Metadata } from 'next'

const SITE_URL = 'https://nizarrahme.com'

export const metadata: Metadata = {
  title: 'About NIZAR RAHME | Domain Investor, Syria',
  description:
    'NIZAR RAHME is a domain investor based in Syria. He invests in and curates brandable domain names for AI, SaaS, fintech and technology businesses, and lists them on Atom, Afternic and Sedo.',
  alternates: { canonical: '/about' },
}

const criteria = [
  'Brandability: does it sound like a real company, not a keyword string?',
  'Length: shorter is generally better, preferably under 12 characters.',
  'Memorability: can someone recall the name after hearing it once?',
  'Pronounceability: can it be said out loud without confusion?',
  'Industry fit: does it align with a growing sector like AI, SaaS, fintech or digital services?',
  'Extension quality: .com preferred.',
  'Practical value: would a real business benefit from owning this name?',
]

export default function AboutPage() {
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    url: `${SITE_URL}/about`,
    name: 'About NIZAR RAHME',
    mainEntity: {
      '@type': 'Person',
      '@id': `${SITE_URL}/#person`,
      name: 'NIZAR RAHME',
      jobTitle: 'Domain Investor',
      url: SITE_URL,
      address: { '@type': 'PostalAddress', addressCountry: 'SY' },
      sameAs: [
        'https://x.com/mr_nizarrahme',
        'https://www.linkedin.com/in/nizarrahme',
        'https://www.instagram.com/mr_nizarrahme',
        'https://www.facebook.com/mr.nizarrahme',
      ],
    },
  }
  return (
    <main className="min-h-screen bg-[#0c3b2a] text-[#f3ecd9] px-6 py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="mx-auto max-w-3xl">
        <a href="/" className="text-sm underline underline-offset-4 text-[#a9c4b4]">nizarrahme.com</a>
        <h1 className="font-display text-4xl sm:text-5xl mt-4">NIZAR RAHME, domain investor in Syria</h1>
        <p className="mt-6 text-lg text-[#cfe0d5]">
          I&rsquo;m NIZAR RAHME, a domain investor based in Syria. I invest in and curate domain names for businesses
          operating in AI, SaaS, fintech, technology and the broader digital economy. I have been investing in digital
          assets since 2023, and my names are also listed on Atom, Afternic and Sedo.
        </p>
        <p className="mt-4 text-[#cfe0d5]">
          My approach is straightforward: I look for names that are short, memorable and genuinely brandable, names that
          could serve as the foundation for a real business. I don&rsquo;t register names at scale or flip domains for
          quick returns. Each name in the catalog is selected with specific industries and use cases in mind.
        </p>
        <h2 className="font-display text-2xl text-[#ffd83a] mt-10">How I choose a domain name</h2>
        <ul className="mt-3 list-disc pl-6 space-y-1.5 text-[#cfe0d5]">
          {criteria.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <h2 className="font-display text-2xl text-[#ffd83a] mt-10">Beyond domains</h2>
        <p className="mt-3 text-[#cfe0d5]">
          I have hands-on experience building WordPress websites, creating digital content and working with
          AI-assisted workflows. This background informs how I evaluate names: I think about how a domain will work in
          context, not just how it sounds.
        </p>
        <h2 className="font-display text-2xl text-[#ffd83a] mt-10">Buy a domain or get in touch</h2>
        <p className="mt-3 text-[#cfe0d5]">
          Browse the <a className="underline underline-offset-4 hover:text-[#ffd83a]" href="/portfolio">full portfolio</a>{' '}
          and use the Make an Offer form on any domain page, or reach me on{' '}
          <a className="underline underline-offset-4 hover:text-[#ffd83a]" href="https://www.linkedin.com/in/nizarrahme">LinkedIn</a>{' '}
          or{' '}
          <a className="underline underline-offset-4 hover:text-[#ffd83a]" href="https://x.com/mr_nizarrahme">X</a>.
        </p>
      </div>
    </main>
  )
}
