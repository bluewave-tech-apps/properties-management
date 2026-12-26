import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { ArrowLeft, Building2, Lock } from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocaleToggle } from '@/components/ui/locale-toggle'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { signInFn } from '@/core/auth/auth-fns'
import { publicEnv } from '@/core/env'

const LoginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

type LoginFormValues = z.infer<typeof LoginFormSchema>

export const Route = createFileRoute('/admin-login')({
  head: () => ({
    meta: [
      { title: `Admin Sign In — ${publicEnv.PUBLIC_SITE_NAME}` },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: AdminLoginPage,
})

function AdminLoginPage() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(LoginFormSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null)
    const res = await signInFn({ data: values })
    if (!res.ok) {
      setServerError(res.error)
      return
    }
    await navigate({ to: '/admin' })
  }

  return (
    <div className="hero-canvas-glow relative flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-4 py-12">
      <div className="absolute end-4 top-4 flex items-center gap-2">
        <ThemeToggle />
        <LocaleToggle />
      </div>

      <Card className="w-full max-w-md rounded-2xl border-border bg-card shadow-mistral-flyout">
        <CardHeader className="space-y-3 pb-4 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-canary text-ink-deep shadow-mistral-xs">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <CardTitle className="font-display text-2xl font-semibold text-foreground">
              Admin Sign In
            </CardTitle>
            <CardDescription className="mt-1.5">
              Sign in with your administrator account to manage listings and customers.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="admin@example.com"
                {...register('email')}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                {...register('password')}
              />
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            {serverError && (
              <div
                role="alert"
                className="rounded-lg border border-tint-coral-ink/25 bg-tint-coral px-3 py-2 text-sm text-tint-coral-ink"
              >
                {serverError}
              </div>
            )}

            <Button type="submit" className="w-full gap-2" disabled={isSubmitting}>
              <Lock className="h-4 w-4" />
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>

            <div className="pt-1 text-center">
              <Link
                to="/"
                className="inline-flex items-center gap-1 text-xs font-medium text-cobalt hover:underline"
              >
                <ArrowLeft className="h-3 w-3 rtl:rotate-180" /> Back to public site
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
