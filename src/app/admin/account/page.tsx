import { PasswordForm } from './password-form'

export const dynamic = 'force-dynamic'

export default function AdminAccountPage() {
  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <h1 className="font-display text-3xl font-semibold">Change password</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Enter your current password, then choose a new one (at least 12 characters).
          Other devices signed in to this account will be signed out.
        </p>
      </div>
      <PasswordForm />
    </div>
  )
}
