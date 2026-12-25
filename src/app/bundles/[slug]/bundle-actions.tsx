'use client'

import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BundleShare } from '@/components/bundles/bundle-share'

type Props = {
  title: string
  text: string
  path: string
  offerLabel: string
}

export function BundleActions({ title, text, path, offerLabel }: Props) {
  const router = useRouter()

  // The offer form lives on the home page and prefills from the query string.
  const makeOffer = () => {
    router.push(`/?offer=${encodeURIComponent(offerLabel)}`)
  }

  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <Button
        onClick={makeOffer}
        className="group inline-flex items-center gap-2 rounded-full bg-[#ffd83a] px-5 py-2.5 text-sm font-semibold text-[#0a3022] transition hover:bg-[#ffe36b]"
      >
        Get this bundle
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </Button>
      <BundleShare
        title={title}
        text={text}
        path={path}
        ariaLabel={`Share ${title}`}
        className="h-10 w-10 rounded-full border border-surface-border text-[#f6f0de] hover:border-[#ffd83a]/60 hover:text-[#ffd83a]"
        iconClassName="h-4.5 w-4.5"
      />
    </div>
  )
}
