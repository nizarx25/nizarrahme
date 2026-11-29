'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'

type Bundle = {
  id: string
  name: string
  description: string
  price: number
  originalPrice: number | null
  domainIds: string[]
  domains: { id: string; name: string }[]
  active: boolean
  sortOrder: number
}
type DomainOpt = { id: string; name: string }

const money = (n: number) => '$' + n.toLocaleString('en-US')

type Form = {
  id: string | null
  name: string
  description: string
  price: string
  originalPrice: string
  sortOrder: string
  active: boolean
  domainIds: string[]
}
const EMPTY: Form = { id: null, name: '', description: '', price: '', originalPrice: '', sortOrder: '0', active: true, domainIds: [] }

export function BundlesManager() {
  const { toast } = useToast()
  const [bundles, setBundles] = useState<Bundle[] | null>(null)
  const [domains, setDomains] = useState<DomainOpt[]>([])
  const [form, setForm] = useState<Form | null>(null)
  const [saving, setSaving] = useState(false)
  const [q, setQ] = useState('')
  const [toDelete, setToDelete] = useState<Bundle | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/bundles')
    if (res.ok) setBundles((await res.json()).bundles)
    else setBundles([])
  }, [])

  useEffect(() => {
    load()
    ;(async () => {
      const all: DomainOpt[] = []
      for (let page = 1; page <= 10; page++) {
        const res = await fetch(`/api/admin/domains?limit=100&page=${page}`)
        if (!res.ok) break
        const j = await res.json()
        all.push(...j.domains.map((d: DomainOpt) => ({ id: d.id, name: d.name })))
        if (all.length >= j.total) break
      }
      all.sort((a, b) => a.name.localeCompare(b.name))
      setDomains(all)
    })()
  }, [load])

  const nameById = useMemo(() => new Map(domains.map((d) => [d.id, d.name])), [domains])
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (s ? domains.filter((d) => d.name.toLowerCase().includes(s)) : domains).slice(0, 60)
  }, [domains, q])

  const toggleDomain = (id: string) =>
    setForm((f) =>
      f ? { ...f, domainIds: f.domainIds.includes(id) ? f.domainIds.filter((x) => x !== id) : [...f.domainIds, id] } : f
    )

  const openEdit = (b: Bundle) =>
    setForm({
      id: b.id,
      name: b.name,
      description: b.description,
      price: String(b.price),
      originalPrice: b.originalPrice != null ? String(b.originalPrice) : '',
      sortOrder: String(b.sortOrder),
      active: b.active,
      domainIds: b.domainIds,
    })

  const save = async () => {
    if (!form) return
    setSaving(true)
    const payload = {
      name: form.name,
      description: form.description,
      price: form.price === '' ? NaN : Number(form.price),
      originalPrice: form.originalPrice === '' ? null : Number(form.originalPrice),
      sortOrder: Number(form.sortOrder) || 0,
      active: form.active,
      domainIds: form.domainIds,
    }
    const res = await fetch(form.id ? `/api/admin/bundles/${form.id}` : '/api/admin/bundles', {
      method: form.id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    setSaving(false)
    if (res.ok) {
      toast({ title: form.id ? 'Bundle updated' : 'Bundle created' })
      setForm(null)
      setQ('')
      load()
    } else {
      const j = await res.json().catch(() => ({}))
      toast({ title: 'Could not save', description: j.error || 'Check the fields and try again.', variant: 'destructive' })
    }
  }

  const toggleActive = async (b: Bundle, active: boolean) => {
    setBundles((list) => (list ? list.map((x) => (x.id === b.id ? { ...x, active } : x)) : list))
    const res = await fetch(`/api/admin/bundles/${b.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active }),
    })
    if (!res.ok) {
      toast({ title: 'Could not update', variant: 'destructive' })
      load()
    }
  }

  const remove = async () => {
    if (!toDelete) return
    const res = await fetch(`/api/admin/bundles/${toDelete.id}`, { method: 'DELETE' })
    setToDelete(null)
    if (res.ok) {
      toast({ title: 'Bundle deleted' })
      load()
    } else toast({ title: 'Could not delete', variant: 'destructive' })
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setForm({ ...EMPTY })}>
          <Plus className="h-4 w-4 mr-1" /> New bundle
        </Button>
      </div>

      {bundles === null ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : bundles.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No bundles yet. Create one to show an offer on the home page.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {bundles.map((b) => (
            <Card key={b.id}>
              <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{b.name}</span>
                    <Badge variant="outline">{b.domains.length} domains</Badge>
                    {!b.active && <Badge variant="secondary">Hidden</Badge>}
                  </div>
                  {b.description && <p className="text-sm text-muted-foreground line-clamp-2">{b.description}</p>}
                  <div className="flex flex-wrap gap-1.5">
                    {b.domains.map((d) => (
                      <span key={d.id} className="text-xs rounded-full border px-2 py-0.5">{d.name}</span>
                    ))}
                  </div>
                </div>
                <div className="text-right sm:w-28">
                  <div className="font-semibold">{money(b.price)}</div>
                  {b.originalPrice != null && (
                    <div className="text-xs text-muted-foreground line-through">{money(b.originalPrice)}</div>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <Switch checked={b.active} onCheckedChange={(v) => toggleActive(b, v)} aria-label="Show on home page" />
                  <Button variant="outline" size="icon" onClick={() => openEdit(b)} aria-label="Edit">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => setToDelete(b)} aria-label="Delete">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form?.id ? 'Edit bundle' : 'New bundle'}</DialogTitle>
            <DialogDescription>Choose the domains, then set the bundle price.</DialogDescription>
          </DialogHeader>
          {form && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="b-name">Name</Label>
                <Input id="b-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="AI starter pack" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b-desc">Description</Label>
                <Textarea id="b-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short line shown on the home page" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="b-price">Bundle price ($)</Label>
                  <Input id="b-price" inputMode="numeric" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value.replace(/[^0-9]/g, '') })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="b-orig">Regular total ($)</Label>
                  <Input id="b-orig" inputMode="numeric" placeholder="optional" value={form.originalPrice} onChange={(e) => setForm({ ...form, originalPrice: e.target.value.replace(/[^0-9]/g, '') })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="b-sort">Order</Label>
                  <Input id="b-sort" inputMode="numeric" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value.replace(/[^0-9-]/g, '') })} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Domains ({form.domainIds.length} selected)</Label>
                {form.domainIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {form.domainIds.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleDomain(id)}
                        className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs"
                      >
                        {nameById.get(id) || 'Removed domain'} <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}
                <Input placeholder="Search domains" value={q} onChange={(e) => setQ(e.target.value)} />
                <div className="max-h-44 overflow-y-auto rounded-md border divide-y">
                  {filtered.map((d) => {
                    const on = form.domainIds.includes(d.id)
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => toggleDomain(d.id)}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-sm hover:bg-muted ${on ? 'bg-primary/5 font-medium' : ''}`}
                      >
                        {d.name}
                        {on && <span className="text-xs">Added</span>}
                      </button>
                    )
                  })}
                  {filtered.length === 0 && <div className="px-3 py-3 text-sm text-muted-foreground">No match</div>}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Switch id="b-active" checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
                <Label htmlFor="b-active">Show on home page</Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this bundle?</DialogTitle>
            <DialogDescription>{toDelete?.name} will be removed. The domains stay as they are.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>Cancel</Button>
            <Button variant="destructive" onClick={remove}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
