import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { audit } from '@/lib/audit'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Auth check
  const auth = await requireAuth(request)
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 })
  }

  try {
    const { id } = await params

    // Verify domain exists
    const existing = await db.domain.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Domain not found' }, { status: 404 })
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    const data = body as Record<string, unknown>

    // Build update data with only allowed fields
    const updateData: Record<string, unknown> = {}

    const allowedFields = [
      'name', 'normalizedName', 'slug', 'extension', 'category',
      'tags', 'shortDescription', 'useCases', 'status', 'featured',
      'price', 'showPrice', 'saleType', 'wholesale', 'wholesalePrice', 'originalPrice', 'sourceMarketplace', 'sourceUrl',
      'registrar', 'domainScore', 'tldsTaken', 'tldsDeveloped',
      'expirationDate', 'legalReviewRequired', 'publicNotes', 'internalNotes',
    ]

    for (const field of allowedFields) {
      if (data[field] !== undefined) {
        if (field === 'tags' || field === 'useCases') {
          // Ensure these are stored as JSON strings
          updateData[field] = JSON.stringify(data[field])
        } else if (field === 'expirationDate') {
          if (data[field] === null || data[field] === '') {
            updateData[field] = null
          } else {
            updateData[field] = new Date(data[field] as string)
          }
        } else {
          updateData[field] = data[field]
        }
      }
    }

    // Renaming: keep the derived fields in step (slug stays as is so public links keep working)
    if (typeof updateData.name === 'string') {
      const newName = updateData.name.trim()
      if (!newName) {
        return NextResponse.json({ error: 'Name cannot be empty' }, { status: 400 })
      }
      updateData.name = newName
      if (data.normalizedName === undefined) updateData.normalizedName = newName.toLowerCase()
      if (data.extension === undefined) {
        const idx = newName.lastIndexOf('.')
        updateData.extension = idx >= 0 ? newName.slice(idx).toLowerCase() : '.com'
      }
      const clash = await db.domain.findFirst({
        where: { normalizedName: newName.toLowerCase(), NOT: { id } },
        select: { id: true },
      })
      if (clash) {
        return NextResponse.json({ error: 'Another domain already has this name' }, { status: 409 })
      }
    }

    const updatedDomain = await db.domain.update({
      where: { id },
      data: updateData,
    })

    await audit(request, {
      event: 'domain_edit',
      email: auth.email,
      detail: `update:${updatedDomain.name ?? existing.name}`,
    })

    return NextResponse.json({ domain: updatedDomain })
  } catch (error) {
    console.error('Error updating domain:', error)
    return NextResponse.json({ error: 'Failed to update domain' }, { status: 500 })
  }
}
