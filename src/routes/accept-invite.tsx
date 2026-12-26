import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Building2, CheckCircle2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getSiteName, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { acceptInvitationFn } from '@/modules/identity/interface/server-fns'

export const Route = createFileRoute('/accept-invite')({
  validateSearch: z.object({ token: z.string().optional() }),
  component: AcceptInvitePage,
})

function AcceptInvitePage() {
  const { t } = useTranslation(['public', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(t('meta.acceptInviteTitle', { siteName }))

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
      setError(t('auth.invite.missingToken'))
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await acceptInvitationFn({ data: { token, displayName, password } })
      setDone(true)
    } catch (err) {
      setError(translateError(err, t))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md border-border">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-xl bg-cobalt text-white">
            {done ? <CheckCircle2 className="h-6 w-6" /> : <Building2 className="h-6 w-6" />}
          </div>
          <CardTitle>{done ? t('auth.invite.successTitle') : t('auth.invite.title')}</CardTitle>
          <CardDescription>
            {done ? t('auth.invite.successBody') : t('auth.invite.subtitle')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {done ? (
            <Button className="w-full" onClick={() => navigate({ to: '/admin-login' })}>
              {t('auth.invite.goToLogin')}
            </Button>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {!token && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {t('auth.invite.noTokenBanner')}
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="displayName">{t('auth.invite.displayNameLabel')}</Label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                  minLength={2}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">{t('auth.invite.passwordLabel')}</Label>
                <Input
                  id="password"
                  type="password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={12}
                />
              </div>
              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}
              <Button type="submit" className="w-full" disabled={submitting || !token}>
                {submitting ? t('auth.invite.submitting') : t('auth.invite.submit')}
              </Button>
              <div className="text-center text-xs">
                <Link to="/admin-login" className="text-cobalt hover:underline">
                  {t('auth.invite.alreadyHaveAccount')}
                </Link>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
