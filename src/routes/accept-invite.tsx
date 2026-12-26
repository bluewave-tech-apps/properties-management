import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Building2, CheckCircle2 } from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { acceptInvitationFn } from '@/modules/identity/interface/server-fns'

export const Route = createFileRoute('/accept-invite')({
  validateSearch: z.object({ token: z.string().optional() }),
  component: AcceptInvitePage,
})

function AcceptInvitePage() {
  const { token } = Route.useSearch()
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) {
      setError('Missing invitation token.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await acceptInvitationFn({ data: { token, displayName, password } })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept invitation.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md border-emerald-900/15">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-xl bg-emerald-700 text-white">
            {done ? <CheckCircle2 className="h-6 w-6" /> : <Building2 className="h-6 w-6" />}
          </div>
          <CardTitle>{done ? 'Account Activated' : 'Accept Invitation'}</CardTitle>
          <CardDescription>
            {done
              ? 'Your account is ready. You can now sign in with your email and password.'
              : 'Set your display name and a strong password (12+ characters) to activate your account.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {done ? (
            <Button className="w-full" onClick={() => navigate({ to: '/admin-login' })}>
              Go to Sign In
            </Button>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {!token && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  No invitation token provided in the URL.
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="displayName">Full Name</Label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                  minLength={2}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password (min 12 characters)</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={12}
                />
              </div>
              {error && (
                <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}
              <Button type="submit" className="w-full" disabled={submitting || !token}>
                {submitting ? 'Activating…' : 'Activate Account'}
              </Button>
              <div className="text-center text-xs">
                <Link to="/admin-login" className="text-emerald-700 hover:underline">
                  Already have an account? Sign in
                </Link>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
