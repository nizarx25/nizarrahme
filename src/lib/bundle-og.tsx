import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  bundleContentsLine,
  bundleExtensionList,
  formatUsd,
  type ShareableBundle,
} from '@/lib/bundle-share'

export const OG_SIZE = { width: 1200, height: 630 }
export const OG_CONTENT_TYPE = 'image/png'

type FontSet = {
  name: string
  data: ArrayBuffer
  weight: 400 | 600 | 700
  style: 'normal'
}[]

let fontsPromise: Promise<FontSet> | null = null

/** Space Grotesk + Fraunces, the fonts the site already uses. Cached per instance. */
function loadFonts(): Promise<FontSet> {
  if (!fontsPromise) {
    fontsPromise = Promise.all([
      readFile(join(process.cwd(), 'public/fonts/space-grotesk-400.woff')),
      readFile(join(process.cwd(), 'public/fonts/space-grotesk-700.woff')),
      readFile(join(process.cwd(), 'public/fonts/fraunces-600.woff')),
    ]).then(([regular, bold, display]) => {
      const toArrayBuffer = (buffer: Buffer): ArrayBuffer =>
        buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer
      return [
        { name: 'Space Grotesk', data: toArrayBuffer(regular), weight: 400, style: 'normal' as const },
        { name: 'Space Grotesk', data: toArrayBuffer(bold), weight: 700, style: 'normal' as const },
        { name: 'Fraunces', data: toArrayBuffer(display), weight: 600, style: 'normal' as const },
      ]
    })
  }
  return fontsPromise
}

function titleSize(name: string): number {
  if (name.length <= 24) return 78
  if (name.length <= 34) return 66
  if (name.length <= 48) return 54
  return 44
}

/**
 * The share card for one bundle: name, how many domains and which extensions,
 * and the live price. Used by both opengraph-image and twitter-image.
 */
export async function renderBundleOg(bundle: ShareableBundle | null): Promise<ImageResponse> {
  const fonts = await loadFonts()

  const name = bundle?.name ?? 'Domain bundle'
  const count = bundle?.domains.length ?? 0
  const extensions = bundle ? bundleExtensionList(bundle) : []
  const contents = bundle ? bundleContentsLine(bundle) : 'Curated domain bundles'
  const price = bundle ? formatUsd(bundle.price) : ''
  const was = bundle?.originalPrice && bundle.originalPrice > bundle.price ? formatUsd(bundle.originalPrice) : null

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          background: '#0a3022',
          padding: '60px 68px 56px',
          fontFamily: 'Space Grotesk',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* soft brand glow, kept as plain shapes so the renderer never has to parse gradients */}
        <div
          style={{
            position: 'absolute',
            top: -320,
            right: -300,
            width: 720,
            height: 720,
            borderRadius: 9999,
            background: 'rgba(255,216,58,0.055)',
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -320,
            left: -220,
            width: 620,
            height: 620,
            borderRadius: 9999,
            background: 'rgba(39,106,79,0.20)',
            display: 'flex',
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 54,
                height: 54,
                borderRadius: 15,
                background: '#ffd83a',
                color: '#0a3022',
                fontSize: 24,
                fontWeight: 700,
              }}
            >
              NR
            </div>
            <div style={{ display: 'flex', fontSize: 21, letterSpacing: 3, color: '#f6f0de' }}>NIZAR RAHME</div>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '9px 20px',
              borderRadius: 999,
              border: '1px solid rgba(255,216,58,0.45)',
              color: '#ffd83a',
              fontSize: 16,
              letterSpacing: 3,
            }}
          >
            DOMAIN BUNDLE
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, marginTop: 46 }}>
          <div
            style={{
              display: 'flex',
              fontFamily: 'Fraunces',
              fontSize: titleSize(name),
              lineHeight: 1.06,
              color: '#f6f0de',
              letterSpacing: -0.5,
              maxWidth: 1000,
            }}
          >
            {name}
          </div>
          <div style={{ display: 'flex', marginTop: 20, fontSize: 26, color: '#a9c4b4' }}>{contents}</div>

          {extensions.length > 0 && (
            <div style={{ display: 'flex', marginTop: 22, gap: 10 }}>
              {extensions.slice(0, 7).map((extension) => (
                <div
                  key={extension}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '7px 15px',
                    borderRadius: 999,
                    background: 'rgba(39,106,79,0.45)',
                    border: '1px solid #276a4f',
                    color: '#f6f0de',
                    fontSize: 20,
                  }}
                >
                  {extension}
                </div>
              ))}
              {extensions.length > 7 && (
                <div style={{ display: 'flex', alignItems: 'center', padding: '7px 6px', color: '#a9c4b4', fontSize: 20 }}>
                  +{extensions.length - 7}
                </div>
              )}
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            marginTop: 34,
            paddingTop: 24,
            borderTop: '1px solid rgba(39,106,79,0.75)',
            }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16 }}>
              <div style={{ display: 'flex', fontSize: 68, fontWeight: 700, color: '#ffd83a', lineHeight: 1 }}>{price}</div>
              {was && (
                <div style={{ display: 'flex', position: 'relative', fontSize: 26, color: '#a9c4b4', lineHeight: 1.4 }}>
                  {was}
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: '52%',
                      height: 2,
                      background: '#a9c4b4',
                      display: 'flex',
                    }}
                  />
                </div>
              )}
            </div>
            <div style={{ display: 'flex', marginTop: 8, fontSize: 20, color: '#a9c4b4' }}>
              {count > 0 ? `${count} domain${count === 1 ? '' : 's'} included` : 'Curated domain bundles'}
            </div>
          </div>
          <div style={{ display: 'flex', fontSize: 22, color: '#ffd83a', letterSpacing: 1 }}>nizarrahme.com</div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts,
    },
  )
}
