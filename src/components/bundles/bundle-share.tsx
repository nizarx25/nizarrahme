'use client'

import { useCallback, useState } from 'react'
import { Check, Link2, Share2 } from 'lucide-react'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { SITE_URL } from '@/lib/bundle-share'

type Props = {
  /** Headline for the native share sheet. */
  title: string
  /** Message body: bundle name, what it holds and the current price. */
  text: string
  /** Root-relative share path, e.g. /bundles/fogengine-family-15-tld */
  path: string
  className?: string
  iconClassName?: string
  ariaLabel?: string
}

/** True on phones/tablets, where the OS share sheet is the expected behaviour. */
function prefersNativeShare(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false
  try {
    return window.matchMedia('(pointer: coarse)').matches
  } catch {
    return true
  }
}

function absoluteUrl(path: string): string {
  if (typeof window === 'undefined') return `${SITE_URL}${path}`
  return `${window.location.origin}${path}`
}

function legacyCopy(value: string): boolean {
  try {
    const el = document.createElement('textarea')
    el.value = value
    el.setAttribute('readonly', '')
    el.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'
    document.body.appendChild(el)
    el.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(el)
    return ok
  } catch {
    return false
  }
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  )
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.5-3.91 3.77-3.91 1.09 0 2.23.2 2.23.2v2.46h-1.26c-1.24 0-1.62.77-1.62 1.56v1.9h2.77l-.44 2.91h-2.33V22c4.78-.76 8.44-4.92 8.44-9.94Z" />
    </svg>
  )
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12.04 2C6.6 2 2.2 6.4 2.2 11.84c0 1.74.46 3.44 1.32 4.94L2 22l5.36-1.4a9.8 9.8 0 0 0 4.68 1.19h.01c5.43 0 9.84-4.4 9.84-9.84C21.89 6.4 17.47 2 12.04 2Zm5.76 13.94c-.24.68-1.4 1.3-1.94 1.35-.5.05-1.13.07-1.82-.11a16.6 16.6 0 0 1-1.65-.61c-2.9-1.25-4.79-4.16-4.94-4.35-.14-.2-1.17-1.56-1.17-2.98 0-1.42.75-2.12 1.01-2.41.26-.29.57-.36.76-.36l.55.01c.18 0 .41-.03.64.49.24.55.8 1.9.87 2.04.07.14.12.3.02.49-.1.19-.15.31-.29.48-.14.17-.3.37-.43.5-.14.14-.29.29-.12.57.17.29.75 1.23 1.6 2 1.1.98 2.03 1.28 2.32 1.42.29.14.46.12.63-.07.17-.2.72-.84.91-1.13.19-.29.38-.24.64-.14.26.09 1.65.78 1.93.92.29.14.48.21.55.33.07.12.07.69-.17 1.36Z" />
    </svg>
  )
}

export function BundleShare({ title, text, path, className, iconClassName, ariaLabel }: Props) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const shareUrl = absoluteUrl(path)
  const encodedUrl = encodeURIComponent(shareUrl)
  const encodedText = encodeURIComponent(text)

  const handleTrigger = useCallback(async () => {
    if (prefersNativeShare()) {
      try {
        await navigator.share({ title, text, url: shareUrl })
        return
      } catch (error) {
        // The visitor dismissed the sheet: leave everything as it was.
        if ((error as DOMException | undefined)?.name === 'AbortError') return
      }
    }
    setOpen((value) => !value)
  }, [shareUrl, text, title])

  const handleCopy = useCallback(async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl)
      } else if (!legacyCopy(shareUrl)) {
        return
      }
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked: the link is still visible in the address bar.
    }
  }, [shareUrl])

  const itemClass =
    'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#f6f0de] transition-colors hover:bg-[#144a37] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd83a]/60'

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <button
          type="button"
          onClick={handleTrigger}
          aria-label={ariaLabel ?? `Share ${title}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={cn('inline-flex items-center justify-center transition-colors', className)}
        >
          <Share2 className={cn('h-4 w-4', iconClassName)} />
        </button>
      </PopoverAnchor>
      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label={`Share ${title}`}
        className="w-56 rounded-xl border border-[#276a4f] bg-[#0a3022] p-1.5 text-[#f6f0de] shadow-2xl shadow-black/40"
      >
        <p className="px-3 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a9c4b4]">
          Share this bundle
        </p>
        <a
          href={`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className={itemClass}
          onClick={() => setOpen(false)}
        >
          <XIcon className="h-4 w-4" /> X
        </a>
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className={itemClass}
          onClick={() => setOpen(false)}
        >
          <FacebookIcon className="h-4 w-4" /> Facebook
        </a>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${text} ${shareUrl}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={itemClass}
          onClick={() => setOpen(false)}
        >
          <WhatsAppIcon className="h-4 w-4" /> WhatsApp
        </a>
        <button type="button" onClick={handleCopy} className={itemClass}>
          {copied ? <Check className="h-4 w-4 text-[#ffd83a]" /> : <Link2 className="h-4 w-4" />}
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </PopoverContent>
    </Popover>
  )
}
