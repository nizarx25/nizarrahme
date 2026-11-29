/**
 * "Buy a Domain" click effect: the button is pulled inward (shrinks and vanishes),
 * a strong yellow burst pops where it was, then `go` runs (navigation).
 * Falls back to calling `go` right away with reduced motion.
 */
export function buyBurst(btn: HTMLElement | null, go: () => void) {
  if (!btn || typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    go()
    return
  }
  const r = btn.getBoundingClientRect()
  const cx = r.left + r.width / 2
  const cy = r.top + r.height / 2
  // 1) pull inward
  btn.style.pointerEvents = 'none'
  const pull = btn.animate(
    [
      { transform: 'scale(1)', opacity: 1, filter: 'brightness(1)' },
      { transform: 'scale(1.06)', opacity: 1, filter: 'brightness(1.15)', offset: 0.2 },
      { transform: 'scale(0.05)', opacity: 0, filter: 'brightness(1.6)' },
    ],
    { duration: 380, easing: 'cubic-bezier(0.6, 0, 0.9, 0.4)', fill: 'forwards' },
  )
  // 2) burst
  window.setTimeout(() => {
    const mk = (css: string) => {
      const d = document.createElement('div')
      d.setAttribute('aria-hidden', 'true')
      d.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;pointer-events:none;z-index:100;border-radius:9999px;transform:translate(-50%,-50%);${css}`
      document.body.appendChild(d)
      return d
    }
    const all: HTMLElement[] = []
    const ring = mk('width:30px;height:30px;border:4px solid #ffd83a;box-shadow:0 0 40px 8px rgba(255,216,58,0.7)')
    ring.animate(
      [
        { transform: 'translate(-50%,-50%) scale(0.2)', opacity: 1 },
        { transform: 'translate(-50%,-50%) scale(9)', opacity: 0 },
      ],
      { duration: 650, easing: 'cubic-bezier(0.1, 0.8, 0.2, 1)', fill: 'forwards' },
    )
    all.push(ring)
    const flash = mk('width:90px;height:90px;background:radial-gradient(circle,#ffffff 0%,#ffd83a 45%,rgba(255,216,58,0) 70%)')
    flash.animate(
      [
        { transform: 'translate(-50%,-50%) scale(0.3)', opacity: 1 },
        { transform: 'translate(-50%,-50%) scale(5)', opacity: 0 },
      ],
      { duration: 480, easing: 'ease-out', fill: 'forwards' },
    )
    all.push(flash)
    const N = 22
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + Math.random() * 0.3
      const dist = 90 + Math.random() * 130
      const size = 6 + Math.random() * 8
      const p = mk(`width:${size}px;height:${size}px;background:${i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffd83a' : '#f3ecd9'}`)
      p.animate(
        [
          { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(a) * dist}px), calc(-50% + ${Math.sin(a) * dist}px)) scale(0.2)`, opacity: 0 },
        ],
        { duration: 600 + Math.random() * 250, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)', fill: 'forwards' },
      )
      all.push(p)
    }
    window.setTimeout(() => all.forEach((e) => e.remove()), 950)
    // 3) go to the domains page while the burst is still on screen
    window.setTimeout(() => {
      go()
      pull.cancel()
      btn.style.pointerEvents = ''
    }, 220)
  }, 340)
}
