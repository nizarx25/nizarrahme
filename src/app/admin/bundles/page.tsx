import { BundlesManager } from './bundles-manager'

export const dynamic = 'force-dynamic'

export default function AdminBundlesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Bundles</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Group several domains into one offer. Active bundles show as a banner on the home page.
        </p>
      </div>
      <BundlesManager />
    </div>
  )
}
