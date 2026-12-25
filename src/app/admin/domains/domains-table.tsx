'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, Star, StarOff, Save, Loader2, Plus, Trash2, X, ListChecks, Copy, Check } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

type Domain = {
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
}

function EditableText({
  value,
  onCommit,
  disabled,
  className,
  placeholder,
}: {
  value: string
  onCommit: (v: string) => void
  disabled?: boolean
  className?: string
  placeholder?: string
}) {
  const [active, setActive] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!active) return
    // Focus after the double-click finishes, otherwise the browser steals focus back.
    const t = setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }, 50)
    return () => clearTimeout(t)
  }, [active])
  if (active) {
    return (
      <Input
        ref={inputRef}
        className={cn('h-8', className)}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setActive(false)
          if (draft !== value) onCommit(draft)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            setDraft(value)
            setActive(false)
          }
        }}
      />
    )
  }
  return (
    <span
      title={disabled ? undefined : 'Double-click to edit'}
      onDoubleClick={() => {
        if (disabled) return
        setDraft(value)
        setActive(true)
      }}
      className={cn('block rounded px-1 -mx-1', !disabled && 'cursor-text hover:bg-muted/50', className)}
    >
      {value || <span className="text-muted-foreground/60">{placeholder ?? '—'}</span>}
    </span>
  )
}

const STATUSES = ['Available', 'Negotiating', 'Sold'] as const
const PAGE_SIZES = [10, 25, 50, 100, 500] as const

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to the legacy path below
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.top = '-1000px'
    ta.style.left = '-1000px'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

export function DomainsTable({
  domains,
  total,
  page,
  limit,
  filters,
  readOnlyMode = false,
}: {
  domains: Domain[]
  total: number
  page: number
  limit: number
  filters: { search: string; status: string; featured: string }
  readOnlyMode?: boolean
}) {
  const router = useRouter()
  const params = useSearchParams()
  const { toast } = useToast()
  const [, startTransition] = useTransition()

  const [search, setSearch] = useState(filters.search)
  const [editing, setEditing] = useState<Record<string, Partial<Domain>>>({})
  const [saving, setSaving] = useState<Record<string, boolean>>({})
  const [adding, setAdding] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [deleting, setDeleting] = useState<Record<string, boolean>>({})

  // Bulk edit
  type Bulk = { price: string; showPrice: string; status: string; featured: string; wholesale: string; wholesalePrice: string; category: string }
  const emptyBulk: Bulk = { price: '', showPrice: 'keep', status: 'keep', featured: 'keep', wholesale: 'keep', wholesalePrice: '', category: '' }
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulk, setBulk] = useState<Bulk>(emptyBulk)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [selectingAll, setSelectingAll] = useState(false)
  const pageIds = domains.map((d) => d.id)
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id))

  // Names and table position of every row seen so far, so a copy can cover rows
  // selected on other pages (including "select all matching") in table order.
  const namesRef = useRef<Map<string, string>>(new Map())
  const orderRef = useRef<Map<string, number>>(new Map())
  const [namesCopied, setNamesCopied] = useState(false)
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    domains.forEach((d, i) => {
      namesRef.current.set(d.id, d.name)
      orderRef.current.set(d.id, (page - 1) * limit + i)
    })
  }, [domains, page, limit])
  useEffect(() => () => {
    if (copiedTimer.current) clearTimeout(copiedTimer.current)
  }, [])

  function toggleSel(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  function togglePage() {
    setSelected((prev) => {
      const next = new Set(prev)
      if (allOnPage) pageIds.forEach((id) => next.delete(id))
      else pageIds.forEach((id) => next.add(id))
      return next
    })
  }
  async function selectAllMatching() {
    setSelectingAll(true)
    try {
      const ids = new Set<string>()
      const chunk = 100
      for (let pg = 1; pg <= 20; pg++) {
        const q = new URLSearchParams({ limit: String(chunk), page: String(pg) })
        if (filters.search) q.set('search', filters.search)
        if (filters.status) q.set('status', filters.status)
        if (filters.featured) q.set('featured', filters.featured)
        const res = await fetch(`/api/admin/domains?${q.toString()}`)
        if (!res.ok) break
        const j = await res.json()
        j.domains.forEach((d: { id: string; name: string }, i: number) => {
          ids.add(d.id)
          namesRef.current.set(d.id, d.name)
          orderRef.current.set(d.id, (pg - 1) * chunk + i)
        })
        if (ids.size >= j.total) break
      }
      setSelected(ids)
    } finally {
      setSelectingAll(false)
    }
  }
  async function copySelectedNames() {
    const ordered: string[] = []
    const seen = new Set<string>()
    // Rows on the current page first, in table order, using the value as shown.
    domains.forEach((d) => {
      if (!selected.has(d.id)) return
      seen.add(d.id)
      const name = String(getValue(d, 'name') ?? '').trim()
      if (name) ordered.push(name)
    })
    // Rows selected on other pages, in table order.
    const rest = Array.from(selected)
      .filter((id) => !seen.has(id))
      .sort(
        (a, b) =>
          (orderRef.current.get(a) ?? Number.MAX_SAFE_INTEGER) -
          (orderRef.current.get(b) ?? Number.MAX_SAFE_INTEGER)
      )
    rest.forEach((id) => {
      const name = (namesRef.current.get(id) ?? '').trim()
      if (name) ordered.push(name)
    })
    const text = ordered.join('\n')
    if (!text) return
    const ok = await writeClipboard(text)
    if (!ok) {
      toast({
        variant: 'destructive',
        title: 'Copy failed',
        description: 'This browser blocked clipboard access. Try again, or copy the names by hand.',
      })
      return
    }
    setNamesCopied(true)
    if (copiedTimer.current) clearTimeout(copiedTimer.current)
    copiedTimer.current = setTimeout(() => setNamesCopied(false), 2000)
  }

  function changeLimit(next: string) {
    const sp = new URLSearchParams(params.toString())
    sp.set('limit', next)
    const newTotalPages = Math.max(1, Math.ceil(total / Number(next)))
    if (page > newTotalPages) sp.set('page', String(newTotalPages))
    startTransition(() => router.push(`/admin/domains?${sp.toString()}`))
  }

  function bulkSummary(): string[] {
    const out: string[] = []
    if (bulk.price !== '') out.push(`Price = $${bulk.price}`)
    if (bulk.showPrice !== 'keep') out.push(`Show price = ${bulk.showPrice === 'true' ? 'Show' : 'Hide'}`)
    if (bulk.status !== 'keep') out.push(`Status = ${bulk.status}`)
    if (bulk.featured !== 'keep') out.push(`Featured = ${bulk.featured === 'true' ? 'Yes' : 'No'}`)
    if (bulk.wholesale !== 'keep') out.push(`Wholesale = ${bulk.wholesale === 'true' ? 'Yes' : 'No'}`)
    if (bulk.wholesale === 'true' && bulk.wholesalePrice !== '') out.push(`Wholesale price = $${bulk.wholesalePrice}`)
    if (bulk.category.trim()) out.push(`Category = ${bulk.category.trim()}`)
    return out
  }
  async function applyBulk() {
    const patch: Record<string, unknown> = {}
    if (bulk.price !== '') patch.price = Number(bulk.price)
    if (bulk.showPrice !== 'keep') patch.showPrice = bulk.showPrice === 'true'
    if (bulk.status !== 'keep') patch.status = bulk.status
    if (bulk.featured !== 'keep') patch.featured = bulk.featured === 'true'
    if (bulk.wholesale !== 'keep') patch.wholesale = bulk.wholesale === 'true'
    if (bulk.wholesale === 'true' && bulk.wholesalePrice !== '') patch.wholesalePrice = Number(bulk.wholesalePrice)
    if (bulk.category.trim()) patch.category = bulk.category.trim()
    if (Object.keys(patch).length === 0) {
      toast({ variant: 'destructive', title: 'Choose at least one change' })
      return
    }
    setBulkBusy(true)
    try {
      const res = await fetch('/api/admin/domains/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selected), patch }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast({ variant: 'destructive', title: 'Bulk edit failed', description: data.error ?? 'Unknown error' })
        return
      }
      toast({ title: 'Bulk edit done', description: `${data.updated} domains updated.` })
      setBulkOpen(false)
      setBulk(emptyBulk)
      setSelected(new Set())
      router.refresh()
    } catch {
      toast({ variant: 'destructive', title: 'Bulk edit failed', description: 'Network error.' })
    } finally {
      setBulkBusy(false)
    }
  }

  type NewDomainForm = {
    name: string
    category: string
    extension: string
    status: string
    saleType: string
    price: string
    showPrice: boolean
    featured: boolean
    wholesale: boolean
    wholesalePrice: string
    originalPrice: string
    shortDescription: string
  }
  const emptyForm: NewDomainForm = {
    name: '',
    category: 'Brandable',
    extension: '',
    status: 'Available',
    saleType: 'Make an Offer',
    price: '',
    showPrice: false,
    featured: false,
    wholesale: false,
    wholesalePrice: '99',
    originalPrice: '',
    shortDescription: '',
  }
  const [form, setForm] = useState<NewDomainForm>(emptyForm)

  function resetForm() {
    setForm(emptyForm)
  }

  function applyFilters(next: { search?: string; status?: string; featured?: string }) {
    const sp = new URLSearchParams(params.toString())
    if (next.search !== undefined) {
      if (next.search) sp.set('search', next.search)
      else sp.delete('search')
    }
    if (next.status !== undefined) {
      if (next.status) sp.set('status', next.status)
      else sp.delete('status')
    }
    if (next.featured !== undefined) {
      if (next.featured) sp.set('featured', next.featured)
      else sp.delete('featured')
    }
    sp.delete('page')
    startTransition(() => router.push(`/admin/domains?${sp.toString()}`))
  }

  function setField<K extends keyof Domain>(id: string, key: K, value: Domain[K]) {
    setEditing((prev) => ({ ...prev, [id]: { ...prev[id], [key]: value } }))
  }

  function getValue<K extends keyof Domain>(d: Domain, key: K): Domain[K] | undefined {
    const edit = editing[d.id]
    if (edit && key in edit) return edit[key] as Domain[K]
    return d[key]
  }

  async function save(d: Domain) {
    const patch = editing[d.id]
    if (!patch || Object.keys(patch).length === 0) return
    setSaving((s) => ({ ...s, [d.id]: true }))
    try {
      const res = await fetch(`/api/admin/domains/${d.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast({ variant: 'destructive', title: 'Save failed', description: data.error ?? 'Unknown error' })
        return
      }
      toast({ title: 'Saved', description: `${patch.name ?? d.name} updated.` })
      setEditing((prev) => {
        const next = { ...prev }
        delete next[d.id]
        return next
      })
      router.refresh()
    } catch {
      toast({ variant: 'destructive', title: 'Save failed', description: 'Network error.' })
    } finally {
      setSaving((s) => ({ ...s, [d.id]: false }))
    }
  }

  async function createDomain() {
    if (readOnlyMode) return
    const name = form.name.trim()
    if (!name) {
      toast({ variant: 'destructive', title: 'Name is required' })
      return
    }
    setAdding(true)
    try {
      const res = await fetch('/api/admin/domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          category: form.category,
          extension: form.extension || undefined,
          status: form.status,
          saleType: form.saleType,
          price: form.price === '' ? null : Number(form.price),
          showPrice: form.showPrice,
          featured: form.featured,
          wholesale: form.wholesale,
          wholesalePrice: form.wholesale && form.wholesalePrice !== '' ? Number(form.wholesalePrice) : null,
          originalPrice: form.wholesale && form.originalPrice !== '' ? Number(form.originalPrice) : null,
          shortDescription: form.shortDescription,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast({ variant: 'destructive', title: 'Create failed', description: data.error ?? 'Unknown error' })
        return
      }
      toast({ title: 'Domain added', description: `${name} was created.` })
      setCreateOpen(false)
      resetForm()
      router.refresh()
    } catch {
      toast({ variant: 'destructive', title: 'Create failed', description: 'Network error.' })
    } finally {
      setAdding(false)
    }
  }

  async function deleteDomain(d: Domain) {
    if (readOnlyMode) return
    const confirmed = typeof window !== 'undefined'
      ? window.confirm(`Delete ${d.name}? This cannot be undone.`)
      : true
    if (!confirmed) return
    setDeleting((s) => ({ ...s, [d.id]: true }))
    try {
      const res = await fetch(`/api/admin/domains?id=${encodeURIComponent(d.id)}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast({ variant: 'destructive', title: 'Delete failed', description: data.error ?? 'Unknown error' })
        return
      }
      toast({ title: 'Domain deleted', description: `${d.name} was removed.` })
      router.refresh()
    } catch {
      toast({ variant: 'destructive', title: 'Delete failed', description: 'Network error.' })
    } finally {
      setDeleting((s) => ({ ...s, [d.id]: false }))
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div className="space-y-4">
      {readOnlyMode && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-700 dark:text-amber-300">
          Read-only snapshot mode: the catalog is coming from the bundled Vercel JSON data. Changes are disabled until a live database is configured.
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <form
          className="flex items-center gap-2 flex-1"
          onSubmit={(e) => {
            e.preventDefault()
            applyFilters({ search })
          }}
        >
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name or category…"
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>

        <Select
          value={filters.status || 'all'}
          onValueChange={(v) => applyFilters({ status: v === 'all' ? '' : v })}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.featured || 'all'}
          onValueChange={(v) => applyFilters({ featured: v === 'all' ? '' : v })}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Featured" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="true">Featured only</SelectItem>
            <SelectItem value="false">Not featured</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-xs text-muted-foreground">
          Showing {domains.length} of {total} domains · page {page} of {totalPages}
        </div>
        <Dialog open={createOpen} onOpenChange={(open) => {
          setCreateOpen(open)
          if (open) resetForm()
        }}>
          <DialogTrigger asChild>
            <Button size="sm" disabled={readOnlyMode}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              Add domain
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add domain</DialogTitle>
              <DialogDescription>
                Create a new domain entry. Slug is generated automatically.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="d-name">Name</Label>
                <Input
                  id="d-name"
                  placeholder="example.com"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="d-category">Category</Label>
                  <Input
                    id="d-category"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="d-extension">Extension</Label>
                  <Input
                    id="d-extension"
                    placeholder=".com"
                    value={form.extension}
                    onChange={(e) => setForm((f) => ({ ...f, extension: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label>Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label>Sale type</Label>
                  <Input
                    value={form.saleType}
                    onChange={(e) => setForm((f) => ({ ...f, saleType: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="grid gap-1.5 col-span-2">
                  <Label htmlFor="d-price">Price (USD)</Label>
                  <Input
                    id="d-price"
                    type="number"
                    min={0}
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>Show price</Label>
                  <Select
                    value={form.showPrice ? 'true' : 'false'}
                    onValueChange={(v) => setForm((f) => ({ ...f, showPrice: v === 'true' }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="false">Hide</SelectItem>
                      <SelectItem value="true">Show</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="d-desc">Short description</Label>
                <Input
                  id="d-desc"
                  value={form.shortDescription}
                  onChange={(e) => setForm((f) => ({ ...f, shortDescription: e.target.value }))}
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                  className="h-4 w-4"
                />
                Mark as featured
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.wholesale}
                  onChange={(e) => setForm((f) => ({ ...f, wholesale: e.target.checked }))}
                  className="h-4 w-4"
                />
                Show in Wholesale section (home page)
              </label>
              {form.wholesale && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="d-wprice">Wholesale price (USD)</Label>
                    <Input
                      id="d-wprice"
                      type="number"
                      min={0}
                      value={form.wholesalePrice}
                      onChange={(e) => setForm((f) => ({ ...f, wholesalePrice: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="d-oprice">Original price (crossed out, optional)</Label>
                    <Input
                      id="d-oprice"
                      type="number"
                      min={0}
                      value={form.originalPrice}
                      onChange={(e) => setForm((f) => ({ ...f, originalPrice: e.target.value }))}
                    />
                  </div>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={adding}>
                Cancel
              </Button>
              <Button onClick={createDomain} disabled={adding}>
                {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                <span className="ml-1">{adding ? 'Creating…' : 'Create'}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm">
          <ListChecks className="h-4 w-4" />
          <span className="font-medium">{selected.size} selected</span>
          {selected.size < total && (
            <Button variant="link" size="sm" className="h-auto p-0" onClick={selectAllMatching} disabled={selectingAll}>
              {selectingAll ? 'Selecting…' : `Select all ${total} matching`}
            </Button>
          )}
          <div className="ml-auto flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={copySelectedNames} aria-label="Copy selected domain names">
              {namesCopied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span className="ml-1">{namesCopied ? 'Copied' : 'Copy names'}</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>Clear</Button>
            <Button size="sm" onClick={() => { setBulk(emptyBulk); setBulkOpen(true) }} disabled={readOnlyMode}>Bulk edit</Button>
          </div>
        </div>
      )}

      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bulk edit {selected.size} domains</DialogTitle>
            <DialogDescription>Only the fields you change are applied. Leave the rest on "No change".</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="b-price">Price (USD)</Label>
                <Input id="b-price" type="number" min={0} placeholder="No change" value={bulk.price} onChange={(e) => setBulk((b) => ({ ...b, price: e.target.value }))} />
              </div>
              <div className="grid gap-1.5">
                <Label>Show price</Label>
                <Select value={bulk.showPrice} onValueChange={(v) => setBulk((b) => ({ ...b, showPrice: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="keep">No change</SelectItem>
                    <SelectItem value="true">Show</SelectItem>
                    <SelectItem value="false">Hide</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Status</Label>
                <Select value={bulk.status} onValueChange={(v) => setBulk((b) => ({ ...b, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="keep">No change</SelectItem>
                    {STATUSES.map((s) => (<SelectItem key={s} value={s}>{s}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="b-cat">Category</Label>
                <Input id="b-cat" placeholder="No change" value={bulk.category} onChange={(e) => setBulk((b) => ({ ...b, category: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Featured</Label>
                <Select value={bulk.featured} onValueChange={(v) => setBulk((b) => ({ ...b, featured: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="keep">No change</SelectItem>
                    <SelectItem value="true">Yes</SelectItem>
                    <SelectItem value="false">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Wholesale</Label>
                <Select value={bulk.wholesale} onValueChange={(v) => setBulk((b) => ({ ...b, wholesale: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="keep">No change</SelectItem>
                    <SelectItem value="true">Yes</SelectItem>
                    <SelectItem value="false">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {bulk.wholesale === 'true' && (
              <div className="grid gap-1.5">
                <Label htmlFor="b-wp">Wholesale price (USD, default 99 if empty)</Label>
                <Input id="b-wp" type="number" min={0} value={bulk.wholesalePrice} onChange={(e) => setBulk((b) => ({ ...b, wholesalePrice: e.target.value }))} />
              </div>
            )}
            <div className="rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
              {bulkSummary().length ? `Will set on ${selected.size} domains: ${bulkSummary().join(', ')}` : 'No changes chosen yet.'}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkOpen(false)} disabled={bulkBusy}>Cancel</Button>
            <Button onClick={applyBulk} disabled={bulkBusy || bulkSummary().length === 0}>
              {bulkBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              <span className={bulkBusy ? 'ml-1' : ''}>Apply to {selected.size}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Table */}
      <div className="rounded-md border border-border/40 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <input type="checkbox" className="h-4 w-4" aria-label="Select all on this page" checked={allOnPage} onChange={togglePage} disabled={readOnlyMode} />
              </TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Price (USD)</TableHead>
              <TableHead>Show price</TableHead>
              <TableHead>Featured</TableHead>
              <TableHead>Wholesale</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {domains.map((d) => {
              const dirty = !!editing[d.id] && Object.keys(editing[d.id]).length > 0
              const isSaving = !!saving[d.id]
              return (
                <TableRow key={d.id} data-state={selected.has(d.id) ? 'selected' : undefined}>
                  <TableCell className="w-8">
                    <input type="checkbox" className="h-4 w-4" aria-label={`Select ${d.name}`} checked={selected.has(d.id)} onChange={() => toggleSel(d.id)} disabled={readOnlyMode} />
                  </TableCell>
                  <TableCell className="font-medium">
                    <div className="flex items-center">
                      <EditableText
                        value={String(getValue(d, 'name') ?? '')}
                        onCommit={(v) => setField(d.id, 'name', v)}
                        disabled={isSaving || readOnlyMode}
                      />
                      {dirty && <span className="ml-2 text-xs text-amber-500">●</span>}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    <EditableText
                      value={String(getValue(d, 'category') ?? '')}
                      onCommit={(v) => setField(d.id, 'category', v)}
                      disabled={isSaving || readOnlyMode}
                    />
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-[10rem]">
                    <EditableText
                      value={String(getValue(d, 'shortDescription') ?? '')}
                      onCommit={(v) => setField(d.id, 'shortDescription', v)}
                      disabled={isSaving || readOnlyMode}
                      placeholder="Add description"
                      className="truncate"
                    />
                  </TableCell>
                  <TableCell>
                    <Select
                      value={String(getValue(d, 'status'))}
                      onValueChange={(v) => setField(d.id, 'status', v)}
                      disabled={isSaving || readOnlyMode}
                    >
                      <SelectTrigger className="w-32 h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min={0}
                      className="h-8 w-24"
                      value={getValue(d, 'price') ?? ''}
                      onChange={(e) => {
                        const v = e.target.value
                        setField(d.id, 'price', v === '' ? null : Number(v))
                      }}
                      disabled={isSaving || readOnlyMode}
                    />
                  </TableCell>
                  <TableCell>
                    <Select
                      value={String(getValue(d, 'showPrice'))}
                      onValueChange={(v) => setField(d.id, 'showPrice', v === 'true')}
                      disabled={isSaving || readOnlyMode}
                    >
                      <SelectTrigger className="w-24 h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="true">Show</SelectItem>
                        <SelectItem value="false">Hide</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setField(d.id, 'featured', !getValue(d, 'featured'))}
                      disabled={isSaving || readOnlyMode}
                      aria-label="Toggle featured"
                    >
                      {getValue(d, 'featured') ? (
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      ) : (
                        <StarOff className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Button
                        variant={getValue(d, 'wholesale') ? 'default' : 'outline'}
                        size="sm"
                        className="h-8 px-2 text-xs"
                        onClick={() => {
                          const on = !getValue(d, 'wholesale')
                          setField(d.id, 'wholesale', on)
                          if (on && getValue(d, 'wholesalePrice') == null) setField(d.id, 'wholesalePrice', 99)
                        }}
                        disabled={isSaving || readOnlyMode}
                        aria-label="Toggle wholesale"
                      >
                        {getValue(d, 'wholesale') ? 'Yes' : 'No'}
                      </Button>
                      {getValue(d, 'wholesale') && (
                        <Input
                          type="number"
                          min={0}
                          className="h-8 w-20"
                          aria-label="Wholesale price"
                          value={getValue(d, 'wholesalePrice') ?? ''}
                          onChange={(e) => {
                            const v = e.target.value
                            setField(d.id, 'wholesalePrice', v === '' ? null : Number(v))
                          }}
                          disabled={isSaving || readOnlyMode}
                        />
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right min-w-[11.5rem]">
                    <div className="flex items-center justify-end gap-2">
                      {dirty && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isSaving}
                            onClick={() =>
                              setEditing((prev) => {
                                const next = { ...prev }
                                delete next[d.id]
                                return next
                              })
                            }
                            aria-label="Cancel changes"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" disabled={isSaving || readOnlyMode} onClick={() => save(d)}>
                            {isSaving ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Save className="h-3.5 w-3.5" />
                            )}
                            <span className="ml-1">Save</span>
                          </Button>
                        </>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        disabled={readOnlyMode || !!saving[d.id]}
                        onClick={() => deleteDomain(d)}
                        aria-label={`Delete ${d.name}`}
                      >
                        {deleting[d.id] ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
            {domains.length === 0 && (
              <TableRow>
                <TableCell colSpan={12} className="text-center text-sm text-muted-foreground py-12">
                  No domains match the current filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="flex items-center gap-2 mr-auto">
          <span className="text-xs text-muted-foreground whitespace-nowrap">Rows per page</span>
          <Select value={String(limit)} onValueChange={changeLimit}>
            <SelectTrigger className="h-8 w-[4.75rem]" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => {
            const sp = new URLSearchParams(params.toString())
            sp.set('page', String(page - 1))
            router.push(`/admin/domains?${sp.toString()}`)
          }}
        >
          Previous
        </Button>
        <div className="text-xs text-muted-foreground px-2">
          {page} / {totalPages}
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => {
            const sp = new URLSearchParams(params.toString())
            sp.set('page', String(page + 1))
            router.push(`/admin/domains?${sp.toString()}`)
          }}
        >
          Next
        </Button>
      </div>

      <div className="flex items-center gap-2 text-xs">
        <Badge variant="secondary" className="font-normal">
          {total}
        </Badge>
        <span className="text-muted-foreground">total domains</span>
      </div>
    </div>
  )
}