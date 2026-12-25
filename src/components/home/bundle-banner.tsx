'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react'
import { useNavigation } from '@/store/navigation'
import { BundleShare } from '@/components/bundles/bundle-share'
import { bundlePath, bundleShareText, bundleShareTitle } from '@/lib/bundle-share'

type PublicBundle = {
  id: string
  name: string
  description: string
  price: number
  originalPrice: number | null
  domains: { name: string; slug: string; extension: string }[]
}

const money = (n: number) => '$' + n.toLocaleString('en-US')

export function BundleBanner() {
  const nav = useNavigation()
  const reduce = useReducedMotion()
  const [idx, setIdx] = useState(0)
  const [closed, setClosed] = useState(false)
  const [paused, setPaused] = useState(false)

  const { data } = useQuery<PublicBundle[]>({
    queryKey: ['bundles'],
    queryFn: async () => {
      const res = await fetch('/api/bundles')
      if (!res.ok) return []
      return (await res.json()).bundles as PublicBundle[]
    },
    staleTime: 60_000,
  })
  const bundles = data ?? []
  const n = bundles.length

  useEffect(() => {
    if (n < 2 || paused || reduce) return
    const t = setInterval(() => setIdx((i) => (i + 1) % n), 7000)
    return () => clearInterval(t)
  }, [n, paused, reduce])

  if (closed || n === 0) return null
  const b = bundles[Math.min(idx, n - 1)]
  const save = b.originalPrice && b.originalPrice > b.price ? b.originalPrice - b.price : 0

  const ask = () => {
    nav.setOfferDomainName(`Bundle: ${b.name} (${b.domains.map((d) => d.name).join(', ')})`)
    nav.setShowOfferForm(true)
  }

  return (
    <section
      aria-label="Domain bundles"
      className="no-shine relative overflow-hidden bg-[#ffd83a] text-[#0c3b2a] border-b-4 border-[#0c3b2a]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {!reduce && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
          initial={{ x: '-120%' }}
          animate={{ x: '420%' }}
          transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 5, ease: 'easeInOut' }}
        />
      )}
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 py-5 sm:py-6 flex items-center gap-3">
        {n > 1 && (
          <button aria-label="Previous bundle" onClick={() => setIdx((idx - 1 + n) % n)} className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0c3b2a]/10 hover:bg-[#0c3b2a] hover:text-[#ffd83a] transition-colors">
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={b.id}
              initial={reduce ? false : { opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? undefined : { opacity: 0, x: -24 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-8"
            >
              <div className="min-w-0 lg:flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0c3b2a] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#ffd83a]">
                  <Sparkles className="h-3.5 w-3.5" /> Special bundle offer
                  {n > 1 && <span className="opacity-70">· {idx + 1}/{n}</span>}
                </span>
                <h2 style={{ color: '#0c3b2a' }} className="mt-2 font-display text-2xl sm:text-3xl font-semibold leading-tight">{b.name}</h2>
                {b.description && <p style={{ color: 'rgba(12,59,42,0.85)' }} className="mt-1 text-sm sm:text-base line-clamp-2">{b.description}</p>}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {b.domains.slice(0, 8).map((d) => (
                    <span key={d.slug} className="rounded-full bg-[#0c3b2a] px-3 py-1 text-xs sm:text-sm font-medium text-[#f3ecd9]">{d.name}</span>
                  ))}
                  {b.domains.length > 8 && <span className="py-1 text-sm font-medium">+{b.domains.length - 8} more</span>}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 lg:flex-col lg:items-end lg:gap-3">
                <div className="lg:text-right leading-none">
                  <div className="font-display text-4xl sm:text-5xl font-bold">{money(b.price)}</div>
                  {save > 0 && (
                    <div className="mt-2 flex items-center gap-2 lg:justify-end">
                      <span className="text-sm line-through opacity-70">{money(b.originalPrice as number)}</span>
                      <span className="rounded-md bg-[#0c3b2a] px-2 py-0.5 text-xs font-bold text-[#ffd83a]">SAVE {money(save)}</span>
                    </div>
                  )}
                </div>
                <button
                  onClick={ask}
                  className="group inline-flex items-center gap-2 rounded-full bg-[#0c3b2a] px-6 py-3 text-sm sm:text-base font-semibold text-[#ffd83a] shadow-lg shadow-[#0c3b2a]/30 transition hover:scale-[1.03] hover:bg-[#0a2a1d]"
                >
                  Get this bundle <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
          {n > 1 && (
            <div className="mt-4 flex gap-2" role="tablist" aria-label="Choose bundle">
              {bundles.map((x, i) => (
                <button
                  key={x.id}
                  role="tab"
                  aria-selected={i === idx}
                  aria-label={`Bundle ${i + 1}`}
                  onClick={() => setIdx(i)}
                  className={`h-2 rounded-full transition-all ${i === idx ? 'w-8 bg-[#0c3b2a]' : 'w-2 bg-[#0c3b2a]/35'}`}
                />
              ))}
            </div>
          )}
        </div>
        {n > 1 && (
          <button aria-label="Next bundle" onClick={() => setIdx((idx + 1) % n)} className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0c3b2a]/10 hover:bg-[#0c3b2a] hover:text-[#ffd83a] transition-colors">
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
        <div className="self-start flex items-center gap-1">
          <BundleShare
            title={bundleShareTitle(b)}
            text={bundleShareText(b)}
            path={bundlePath(b.name)}
            ariaLabel={`Share ${b.name}`}
            className="h-8 w-8 rounded-full bg-[#0c3b2a]/10 text-[#0c3b2a] hover:bg-[#0c3b2a] hover:text-[#ffd83a]"
          />
          <button aria-label="Close" onClick={() => setClosed(true)} className="p-1 opacity-60 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  )
}
