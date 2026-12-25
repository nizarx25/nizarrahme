import { Suspense } from 'react'
import { db } from '@/lib/db'
import { queryFallbackDomains } from '@/lib/fallback-data'
import { DomainsTable } from './domains-table'
import { Skeleton } from '@/components/ui/skeleton'

export const dynamic = 'force-dynamic'

type SearchParams = {
  search?: string
  status?: string
  featured?: string
  page?: string
  limit?: string
}

const PAGE_SIZES = [10, 25, 50, 100, 500]
const DEFAULT_LIMIT = 25

export default async function AdminDomainsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  const requestedLimit = Number(sp.limit)
  const limit = PAGE_SIZES.includes(requestedLimit) ? requestedLimit : DEFAULT_LIMIT

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Domains</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Edit pricing, descriptions, and featured flags.
        </p>
      </div>

      <Suspense
        key={`${sp.search ?? ''}-${sp.status ?? ''}-${sp.featured ?? ''}-${page}`}
        fallback={<Skeleton className="h-96" />}
      >
        <DomainsLoader searchParams={sp} page={page} limit={limit} />
      </Suspense>
    </div>
  )
}

async function DomainsLoader({
  searchParams,
  page,
  limit,
}: {
  searchParams: SearchParams
  page: number
  limit: number
}) {
  const where: Record<string, unknown> = {}
  if (searchParams.search) {
    where.OR = [
      { name: { contains: searchParams.search } },
      { category: { contains: searchParams.search } },
    ]
  }
  if (searchParams.status) where.status = searchParams.status
  if (searchParams.featured === 'true') where.featured = true
  if (searchParams.featured === 'false') where.featured = false

  let domains: Array<{
    id: string
    name: string
    slug: string
    category: string
    shortDescription: string
    wholesale: boolean
    wholesalePrice: number | null
    status: string
    featured: boolean
    price: number | null
    showPrice: boolean
    saleType: string
  }> = []
  let total = 0
  let readOnlyMode = false

  try {
    const [rows, count] = await Promise.all([
      db.domain.findMany({
        where,
        orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          slug: true,
          category: true,
          shortDescription: true,
          wholesale: true,
          wholesalePrice: true,
          status: true,
          featured: true,
          price: true,
          showPrice: true,
          saleType: true,
        },
      }),
      db.domain.count({ where }),
    ])
    domains = rows
    total = count
  } catch {
    readOnlyMode = true
    const fallback = queryFallbackDomains({
      search: searchParams.search,
      status: searchParams.status,
      featured: searchParams.featured,
      page,
      limit,
    })
    domains = fallback.domains.map((domain) => ({
      id: domain.id,
      name: domain.name,
      slug: domain.slug,
      category: domain.category,
      shortDescription: domain.shortDescription,
      wholesale: false,
      wholesalePrice: null,
      status: domain.status,
      featured: domain.featured,
      price: domain.price,
      showPrice: domain.showPrice,
      saleType: domain.saleType,
    }))
    total = fallback.total
  }

  return (
    <DomainsTable
      domains={domains}
      total={total}
      page={page}
      limit={limit}
      readOnlyMode={readOnlyMode}
      filters={{
        search: searchParams.search ?? '',
        status: searchParams.status ?? '',
        featured: searchParams.featured ?? '',
      }}
    />
  )
}