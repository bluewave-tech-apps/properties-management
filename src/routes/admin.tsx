import { useEffect, useMemo, useState } from 'react'
import { createFileRoute, Outlet, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { AdminBottomNav } from '@/components/layout/admin-bottom-nav'
import { AdminCommandPalette } from '@/components/layout/admin-command-palette'
import { AdminHeader } from '@/components/layout/admin-header'
import { ADMIN_NAV_TREE, filterNavByPermission } from '@/components/layout/admin-nav-config'
import { AdminSidebar } from '@/components/layout/admin-sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { getCurrentUserFn, signOutFn, switchActiveCompanyFn } from '@/core/auth/auth-fns'
import { setI18nLanguage } from '@/core/i18n/config'
import { translateError } from '@/core/i18n/format'
import { readLocaleCookie, writeLocaleCookie } from '@/core/i18n/locale-cookie'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listMyNotificationsFn } from '@/modules/audit/interface/server-fns'

export const Route = createFileRoute('/admin')({
  beforeLoad: async () => {
    const user = await getCurrentUserFn()
    if (!user) {
      throw redirect({ to: '/admin-login' })
    }
    return { adminUser: user }
  },
  head: () => ({
    meta: [{ name: 'robots', content: 'noindex, nofollow' }],
  }),
  component: AdminLayout,
})

function AdminLayout() {
  const { t } = useTranslation(['admin', 'errors'])
  const { adminUser } = Route.useRouteContext()
  const navigate = useNavigate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const setLocale = useAdminUiStore((s) => s.setLocale)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Adopt user's saved profile locale if no explicit pm_locale cookie exists
  useEffect(() => {
    if (!readLocaleCookie() && adminUser.preferredLocale) {
      writeLocaleCookie(adminUser.preferredLocale)
      setLocale(adminUser.preferredLocale)
      setI18nLanguage(adminUser.preferredLocale)
    }
  }, [adminUser.preferredLocale, setLocale])

  const navTree = useMemo(
    () => filterNavByPermission(ADMIN_NAV_TREE, adminUser),
    [adminUser],
  )

  const notifQuery = useQuery({
    queryKey: queryKeys.notifications(false),
    queryFn: () => listMyNotificationsFn({ data: {} }),
    refetchInterval: 60_000,
  })

  const unreadCount = notifQuery.data?.unreadCount ?? 0
  const notifItems = useMemo(() => {
    const raw = (notifQuery.data as { items?: Array<{ id: string; title?: string | null; message?: string | null; isRead?: boolean }> } | undefined)?.items
    return raw ?? []
  }, [notifQuery.data])

  const handleSignOut = async () => {
    await signOutFn()
    queryClient.clear()
    await navigate({ to: '/admin-login' })
  }

  const handleCompanyChange = async (companyId: string) => {
    try {
      await switchActiveCompanyFn({ data: { companyId } })
      await queryClient.invalidateQueries()
      await router.invalidate()
      toast.success(t('companySwitched'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <TooltipProvider delayDuration={180}>
      <div className="canvas-dot-grid flex min-h-screen w-full text-foreground">
        <AdminSidebar
          navTree={navTree}
          unreadCount={unreadCount}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          userEmail={adminUser.email}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <AdminHeader
            navTree={navTree}
            userEmail={adminUser.email}
            activeCompanyId={adminUser.activeCompanyId ?? null}
            accessibleCompanies={adminUser.accessibleCompanies}
            unreadCount={unreadCount}
            notifications={notifItems}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onCompanyChange={(id) => void handleCompanyChange(id)}
            onSignOut={() => void handleSignOut()}
          />

          <main className="mx-auto w-full max-w-[1800px] flex-1 px-3.5 py-5 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-10">
            <Outlet />
          </main>
        </div>

        <AdminBottomNav onOpenMenu={() => setMobileMenuOpen(true)} />
        <AdminCommandPalette navTree={navTree} />
      </div>
    </TooltipProvider>
  )
}
