import { db } from '@/lib/db'
import { safeJsonParse } from '@/lib/auth'
import { bundleSlug } from '@/lib/bundle-share'

export type BundleDomain = { id: string; name: string; slug: string; extension: string }

export type BundleDTO = {
  id: string
  name: string
  description: string
  price: number
  originalPrice: number | null
  domainIds: string[]
  domains: BundleDomain[]
  active: boolean
  sortOrder: number
}

type Row = {
  id: string
  name: string
  description: string
  price: number
  originalPrice: number | null
  domainIds: string
  active: boolean
  sortOrder: number
}

/** Load bundles and resolve their domain ids to names. Missing domains are dropped. */
export async function loadBundles(opts: { onlyActive: boolean }): Promise<BundleDTO[]> {
  const rows = (await db.bundle.findMany({
    where: opts.onlyActive ? { active: true } : undefined,
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  })) as Row[]
  const allIds = Array.from(new Set(rows.flatMap((r) => safeJsonParse<string[]>(r.domainIds, []))))
  const domains = allIds.length
    ? await db.domain.findMany({
        where: { id: { in: allIds } },
        select: { id: true, name: true, slug: true, extension: true },
      })
    : []
  const byId = new Map(domains.map((d) => [d.id, d as BundleDomain]))
  return rows.map((r) => {
    const ids = safeJsonParse<string[]>(r.domainIds, [])
    return {
      id: r.id,
      name: r.name,
      description: r.description,
      price: r.price,
      originalPrice: r.originalPrice,
      domainIds: ids,
      domains: ids.map((i) => byId.get(i)).filter((d): d is BundleDomain => !!d),
      active: r.active,
      sortOrder: r.sortOrder,
    }
  })
}

/** Validate and normalise an admin payload. Returns an error string or clean data. */
export function parseBundleInput(body: Record<string, unknown>, partial: boolean):
  | { error: string }
  | { data: Record<string, unknown> } {
  const data: Record<string, unknown> = {}
  if (!partial || body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name) return { error: 'Name is required' }
    if (name.length > 120) return { error: 'Name is too long' }
    data.name = name
  }
  if (body.description !== undefined) {
    data.description = typeof body.description === 'string' ? body.description.trim().slice(0, 600) : ''
  }
  if (!partial || body.price !== undefined) {
    const price = Number(body.price)
    if (!Number.isFinite(price) || price < 0) return { error: 'Price must be a number' }
    data.price = Math.round(price)
  }
  if (body.originalPrice !== undefined) {
    if (body.originalPrice === null || body.originalPrice === '') data.originalPrice = null
    else {
      const o = Number(body.originalPrice)
      if (!Number.isFinite(o) || o < 0) return { error: 'Original price must be a number' }
      data.originalPrice = Math.round(o)
    }
  }
  if (!partial || body.domainIds !== undefined) {
    const ids = Array.isArray(body.domainIds) ? body.domainIds.filter((v): v is string => typeof v === 'string') : []
    if (ids.length === 0) return { error: 'Choose at least one domain' }
    data.domainIds = JSON.stringify(Array.from(new Set(ids)))
  }
  if (body.active !== undefined) data.active = body.active === true
  if (body.sortOrder !== undefined) {
    const n = Number(body.sortOrder)
    data.sortOrder = Number.isFinite(n) ? Math.round(n) : 0
  }
  return { data }
}

/** Find one active bundle by its share slug (the id works too). */
export async function findBundleBySlug(slug: string): Promise<BundleDTO | null> {
  const key = slug.trim().toLowerCase()
  if (!key) return null
  const bundles = await loadBundles({ onlyActive: true })
  return bundles.find((b) => b.id === key || bundleSlug(b.name) === key) ?? null
}
