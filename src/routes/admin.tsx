import { useState } from 'react'
import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Bell,
  Building2,
  Calculator,
  ClipboardCheck,
  FileBarChart2,
  FileSignature,
  FileText,
  GitBranch,
  Home,
  Images,
  KeyRound,
  Landmark,
  Languages,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Network,
  PieChart,
  ScrollText,
  Settings,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Tags,
  UserCheck,
  UserCog,
  Users,
  UsersRound,
  Wallet,
  X,
  Briefcase,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { getCurrentUserFn, signOutFn, switchActiveCompanyFn, updateLocalePreferenceFn } from '@/core/auth/auth-fns'
import { publicEnv } from '@/core/env'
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

interface NavItem {
  to: string
  labelKey: string
  icon: React.ComponentType<{ className?: string }>
  permission?: string
  exact?: boolean
}

interface NavGroup {
  labelKey: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'nav.dashboard',
    items: [
      { to: '/admin', labelKey: 'nav.dashboard', icon: LayoutDashboard, exact: true },
      { to: '/admin/properties', labelKey: 'nav.properties', icon: Home, permission: 'properties.property.view' },
      { to: '/admin/customers', labelKey: 'nav.customers', icon: Users, permission: 'customers.customer.view' },
    ],
  },
  {
    labelKey: 'nav.groupOrganization',
    items: [
      { to: '/admin/organization', labelKey: 'nav.orgDashboard', icon: LayoutDashboard, exact: true, permission: 'organization.dashboard.view' },
      { to: '/admin/organization/companies', labelKey: 'nav.companies', icon: Building2, permission: 'organization.company.view' },
      { to: '/admin/organization/branches', labelKey: 'nav.branches', icon: GitBranch, permission: 'organization.branch.view' },
      { to: '/admin/organization/departments', labelKey: 'nav.departments', icon: Layers, permission: 'organization.department.view' },
      { to: '/admin/organization/org-chart', labelKey: 'nav.orgChart', icon: Network, permission: 'organization.orgchart.view' },
      { to: '/admin/teams', labelKey: 'nav.teams', icon: UsersRound, permission: 'organization.team.view' },
    ],
  },
  {
    labelKey: 'nav.groupPeople',
    items: [
      { to: '/admin/employees', labelKey: 'nav.employees', icon: Users, permission: 'employees.employee.view' },
      { to: '/admin/users', labelKey: 'nav.users', icon: UserCog, permission: 'identity.user.view' },
      { to: '/admin/assignments', labelKey: 'nav.assignments', icon: Briefcase, permission: 'staff_assignments.assignment.view' },
    ],
  },
  {
    labelKey: 'nav.groupPropertyMgmt',
    items: [
      { to: '/admin/properties/dashboard', labelKey: 'nav.pmDashboard', icon: LayoutDashboard, permission: 'properties.property.view' },
      { to: '/admin/properties', labelKey: 'nav.pmProperties', icon: Home, exact: true, permission: 'properties.property.view' },
      { to: '/admin/properties/buildings', labelKey: 'nav.pmBuildings', icon: Building2, permission: 'properties.building.view' },
      { to: '/admin/properties/floors', labelKey: 'nav.pmFloors', icon: Layers, permission: 'properties.floor.view' },
      { to: '/admin/properties/units', labelKey: 'nav.pmUnits', icon: Home, permission: 'properties.unit.view' },
      { to: '/admin/properties/transformations', labelKey: 'nav.pmTransformations', icon: Shuffle, permission: 'properties.unit.view' },
      { to: '/admin/properties/owners', labelKey: 'nav.pmOwners', icon: UserCheck, permission: 'properties.owner.view' },
      { to: '/admin/properties/types', labelKey: 'nav.pmTypes', icon: Tags, permission: 'properties.type.view' },
      { to: '/admin/properties/classifications', labelKey: 'nav.pmClassifications', icon: Network, permission: 'properties.classification.view' },
      { to: '/admin/properties/features', labelKey: 'nav.pmFeatures', icon: Sparkles, permission: 'properties.feature.view' },
      { to: '/admin/properties/amenities', labelKey: 'nav.pmAmenities', icon: Sparkles, permission: 'properties.amenity.view' },
      { to: '/admin/properties/documents', labelKey: 'nav.pmDocuments', icon: FileText, permission: 'properties.document.view' },
      { to: '/admin/properties/media', labelKey: 'nav.pmMedia', icon: Images, permission: 'properties.media.view' },
      { to: '/admin/properties/valuations', labelKey: 'nav.pmValuations', icon: Calculator, permission: 'properties.valuation.view' },
      { to: '/admin/properties/agreements', labelKey: 'nav.pmAgreements', icon: FileSignature, permission: 'properties.agreement.view' },
      { to: '/admin/properties/settings', labelKey: 'nav.pmSettings', icon: Settings, permission: 'organization.company.settings' },
    ],
  },
  {
    labelKey: 'nav.groupOwners',
    items: [
      { to: '/admin/owners/dashboard', labelKey: 'nav.ownersDashboard', icon: LayoutDashboard, permission: 'owners.dashboard.view' },
      { to: '/admin/owners', labelKey: 'nav.ownersList', icon: UserCheck, exact: true, permission: 'owners.owner.view' },
      { to: '/admin/owners/registry', labelKey: 'nav.ownersRegistry', icon: PieChart, permission: 'owners.share.view' },
      { to: '/admin/owners/joint-groups', labelKey: 'nav.ownersJointGroups', icon: UsersRound, permission: 'owners.joint_group.view' },
      { to: '/admin/owners/transfers', labelKey: 'nav.ownersTransfers', icon: Shuffle, permission: 'owners.transfer.view' },
      { to: '/admin/owners/agreements', labelKey: 'nav.ownersAgreements', icon: FileSignature, permission: 'owners.agreement.view' },
      { to: '/admin/owners/financials', labelKey: 'nav.ownersFinancials', icon: Landmark, permission: 'owners.financial.view' },
      { to: '/admin/owners/payouts', labelKey: 'nav.ownersPayouts', icon: Wallet, permission: 'owners.payout.view' },
      { to: '/admin/owners/documents', labelKey: 'nav.ownersDocuments', icon: FileText, permission: 'owners.document.view' },
      { to: '/admin/owners/reports', labelKey: 'nav.ownersReports', icon: FileBarChart2, permission: 'owners.report.view' },
    ],
  },
  {
    labelKey: 'nav.groupSecurity',
    items: [
      { to: '/admin/rbac', labelKey: 'nav.roles', icon: ShieldCheck, exact: true, permission: 'rbac.role.view' },
      { to: '/admin/rbac/permissions', labelKey: 'nav.permissions', icon: KeyRound, permission: 'rbac.permission.view' },
      { to: '/admin/rbac/assignments', labelKey: 'nav.roleAssignments', icon: UserCog, permission: 'rbac.role.view' },
      { to: '/admin/rbac/effective', labelKey: 'nav.effectivePermissions', icon: ShieldCheck, permission: 'rbac.effective_permissions.view' },
      { to: '/admin/rbac/compare', labelKey: 'nav.compareRoles', icon: Layers, permission: 'rbac.role.compare' },
      { to: '/admin/scopes', labelKey: 'nav.scopes', icon: Layers, permission: 'data_scopes.scope.view' },
    ],
  },
  {
    labelKey: 'nav.groupGovernance',
    items: [
      { to: '/admin/approvals', labelKey: 'nav.approvals', icon: ClipboardCheck, permission: 'approvals.request.view' },
      { to: '/admin/audit-logs', labelKey: 'nav.auditLogs', icon: ScrollText, permission: 'audit.log.view' },
      { to: '/admin/notifications', labelKey: 'nav.notifications', icon: Bell },
    ],
  },
]

function AdminLayout() {
  const { adminUser } = Route.useRouteContext()
  const navigate = useNavigate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const locale = useAdminUiStore((s) => s.locale)
  const setLocale = useAdminUiStore((s) => s.setLocale)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const notifQuery = useQuery({
    queryKey: queryKeys.notifications(false),
    queryFn: () => listMyNotificationsFn({ data: {} }),
    refetchInterval: 60_000,
  })

  const handleSignOut = async () => {
    await signOutFn()
    queryClient.clear()
    await navigate({ to: '/admin-login' })
  }

  const handleToggleLocale = async () => {
    const next = locale === 'EN' ? 'AR' : 'EN'
    setLocale(next)
    try {
      await updateLocalePreferenceFn({ data: { locale: next } })
    } catch {
      // client direction still updated immediately
    }
  }

  const handleCompanyChange = async (companyId: string) => {
    try {
      await switchActiveCompanyFn({ data: { companyId } })
      await queryClient.invalidateQueries()
      await router.invalidate()
      toast.success(locale === 'AR' ? 'تم تغيير الشركة النشطة' : 'Active company switched')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to switch company')
    }
  }

  const navContent = (
    <nav className="flex flex-col gap-5 text-sm">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter(
          (item) => !item.permission || hasClientPermission(adminUser, item.permission),
        )
        if (visibleItems.length === 0) return null
        return (
          <div key={group.labelKey} className="space-y-1">
            <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-emerald-900/45">
              {t(group.labelKey)}
            </div>
            {visibleItems.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  activeOptions={{ exact: item.exact }}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-900/80 transition hover:bg-emerald-50 hover:text-emerald-950 [&.active]:bg-emerald-100/80 [&.active]:font-semibold [&.active]:text-emerald-950"
                >
                  <Icon className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span className="truncate">{t(item.labelKey)}</span>
                </Link>
              )
            })}
          </div>
        )
      })}
    </nav>
  )

  return (
    <div className="min-h-screen bg-[#f6faf7]">
      <header className="sticky top-0 z-30 border-b border-emerald-900/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            <Link to="/admin" className="flex items-center gap-2 font-semibold text-emerald-950">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-700 text-white">
                <Building2 className="h-5 w-5" />
              </span>
              <span className="hidden sm:inline">{publicEnv.PUBLIC_SITE_NAME}</span>
              <span className="hidden text-xs font-normal text-emerald-900/50 md:inline">
                / {t('app.admin')}
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {adminUser.accessibleCompanies.length > 0 && (
              <select
                value={adminUser.activeCompanyId ?? ''}
                onChange={(e) => handleCompanyChange(e.target.value)}
                className="h-9 max-w-[180px] rounded-md border border-emerald-900/15 bg-emerald-50/60 px-2.5 text-xs font-medium text-emerald-950 sm:max-w-[220px]"
                aria-label={t('app.selectCompany')}
              >
                {adminUser.accessibleCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {locale === 'AR' ? c.legalNameAr : c.legalNameEn} ({c.code})
                  </option>
                ))}
              </select>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={handleToggleLocale}
              className="gap-1.5 text-xs"
              title={t('app.language')}
            >
              <Languages className="h-3.5 w-3.5" />
              {locale === 'EN' ? 'العربية' : 'EN'}
            </Button>

            <Link
              to="/admin/notifications"
              className="relative grid h-9 w-9 place-items-center rounded-md border border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50"
              aria-label={t('app.notifications')}
            >
              <Bell className="h-4 w-4" />
              {(notifQuery.data?.unreadCount ?? 0) > 0 && (
                <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {notifQuery.data?.unreadCount}
                </span>
              )}
            </Link>

            <span className="hidden text-xs text-emerald-900/60 xl:inline">{adminUser.email}</span>
            <Link to="/" className="hidden text-xs font-medium text-emerald-700 hover:underline md:inline">
              {t('app.viewSite')}
            </Link>
            <Button variant="outline" size="sm" onClick={handleSignOut} className="gap-1.5">
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('app.signOut')}</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1600px] gap-6 px-4 py-6 sm:px-6">
        <aside className="hidden w-60 shrink-0 lg:block">
          <div className="sticky top-22 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-xl border border-emerald-900/10 bg-white p-3 shadow-xs">
            {navContent}
          </div>
        </aside>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="fixed inset-0 bg-emerald-950/35" onClick={() => setMobileMenuOpen(false)} />
            <aside className="relative z-10 h-full w-64 overflow-y-auto bg-white p-4 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-semibold text-emerald-950">{t('app.admin')}</span>
                <Button variant="ghost" size="sm" onClick={() => setMobileMenuOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              {navContent}
            </aside>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
