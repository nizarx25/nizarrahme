'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useNavigation } from '@/store/navigation'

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
      className="bg-[#0a2a1d] text-[#f3ecd9] border-b border-[#ffd83a]/30"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3 flex items-center gap-3">
        {n > 1 && (
          <button aria-label="Previous bundle" onClick={() => setIdx((idx - 1 + n) % n)} className="hidden sm:block p-1 text-[#f3ecd9]/70 hover:text-[#ffd83a]">
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={b.id}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col gap-2 md:flex-row md:items-center md:gap-6"
            >
              <div className="min-w-0 md:flex-1">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#ffd83a]">Bundle offer</span>
                  <span className="font-display text-base sm:text-lg font-semibold">{b.name}</span>
                </div>
                {b.description && <p className="text-sm text-[#cfe3d6] line-clamp-2 mt-0.5">{b.description}</p>}
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {b.domains.slice(0, 8).map((d) => (
                    <span key={d.slug} className="rounded-full border border-[#f3ecd9]/25 px-2 py-0.5 text-xs">{d.name}</span>
                  ))}
                  {b.domains.length > 8 && <span className="text-xs text-[#cfe3d6] py-0.5">+{b.domains.length - 8} more</span>}
                </div>
              </div>
              <div className="flex items-center gap-4 md:justify-end">
                <div className="leading-tight">
                  <div className="font-display text-xl font-semibold text-[#ffd83a]">{money(b.price)}</div>
                  {save > 0 && (
                    <div className="text-xs text-[#cfe3d6]">
                      <span className="line-through">{money(b.originalPrice as number)}</span> · save {money(save)}
                    </div>
                  )}
                </div>
                <button
                  onClick={ask}
                  className="rounded-full bg-[#ffd83a] px-4 py-2 text-sm font-semibold text-[#0c3b2a] hover:bg-[#ffe36b] transition-colors"
                >
                  Ask about this bundle
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
          {n > 1 && (
            <div className="mt-2 flex gap-1.5" role="tablist" aria-label="Choose bundle">
              {bundles.map((x, i) => (
                <button
                  key={x.id}
                  role="tab"
                  aria-selected={i === idx}
                  aria-label={`Bundle ${i + 1}`}
                  onClick={() => setIdx(i)}
                  className={`h-1.5 rounded-full transition-all ${i === idx ? 'w-5 bg-[#ffd83a]' : 'w-1.5 bg-[#f3ecd9]/35'}`}
                />
              ))}
            </div>
          )}
        </div>
        {n > 1 && (
          <button aria-label="Next bundle" onClick={() => setIdx((idx + 1) % n)} className="hidden sm:block p-1 text-[#f3ecd9]/70 hover:text-[#ffd83a]">
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
        <button aria-label="Close" onClick={() => setClosed(true)} className="p-1 text-[#f3ecd9]/60 hover:text-[#f3ecd9] self-start">
          <X className="h-4 w-4" />
        </button>
      </div>
    </section>
  )
}
