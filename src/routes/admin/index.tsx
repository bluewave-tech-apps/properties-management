import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Home,
  Plus,
  Search,
  UserCheck,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { getLandingStatsFn } from '@/modules/properties/interface/server-fns'
import { LandingStats } from '@/modules/landing/presentation/landing-stats'

export const Route = createFileRoute('/admin/')({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({
      queryKey: queryKeys.landingStats,
      queryFn: () => getLandingStatsFn(),
    }),
  component: AdminDashboard,
})

const WORKSPACE_SHORTCUTS = [
  {
    to: '/admin/properties',
    title: 'Manage properties',
    desc: 'Create, edit, structure buildings & units, and track your listings.',
    action: 'Go to properties',
    Icon: Home,
    iconBg: 'bg-cobalt-soft text-cobalt',
  },
  {
    to: '/admin/customers',
    title: 'Manage customers',
    desc: 'See who you are working with and follow up on active inquiries.',
    action: 'Go to customers',
    Icon: Users,
    iconBg: 'bg-canary-soft text-tint-butter-ink dark:text-canary',
  },
  {
    to: '/admin/owners',
    title: 'Owners & shares',
    desc: 'Track ownership registries, joint groups, agreements, and payouts.',
    action: 'Open owners hub',
    Icon: UserCheck,
    iconBg: 'bg-tint-teal text-tint-teal-ink',
  },
  {
    to: '/admin/organization',
    title: 'Organization setup',
    desc: 'Configure companies, branches, departments, teams, and org charts.',
    action: 'Open organization',
    Icon: Building2,
    iconBg: 'bg-tint-rose text-tint-rose-ink',
  },
  {
    to: '/admin/approvals',
    title: 'Approvals & governance',
    desc: 'Review pending requests, audit logs, and system compliance records.',
    action: 'View approvals',
    Icon: ClipboardCheck,
    iconBg: 'bg-ember-soft text-ember-ink',
  },
] as const

function AdminDashboard() {
  const { data } = useQuery({ queryKey: queryKeys.landingStats, queryFn: () => getLandingStatsFn() })
  const setCommandPaletteOpen = useAdminUiStore((s) => s.setCommandPaletteOpen)

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Workspace overview"
        title="Dashboard"
        subtitle="Overview of your properties, ownership portfolio, and team operations."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden sm:inline-flex"
            >
              <Search className="h-4 w-4 text-cobalt" /> Quick jump (⌘K)
            </Button>
            <Button asChild>
              <Link to="/admin/properties/new">
                <Plus className="h-4 w-4" /> Add property
              </Link>
            </Button>
          </>
        }
      />

      {data ? (
        <LandingStats stats={data} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-surface-subtle" />
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {WORKSPACE_SHORTCUTS.map(({ to, title, desc, action, Icon, iconBg }) => (
          <Card
            key={to}
            className="group flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-cobalt/35 hover:shadow-mistral-md"
          >
            <CardHeader className="pb-3">
              <span className={`mb-3 grid h-10 w-10 place-items-center rounded-xl ${iconBg}`}>
                <Icon className="h-5 w-5" />
              </span>
              <CardTitle className="text-base">{title}</CardTitle>
              <CardDescription>{desc}</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <Button asChild variant="outline" size="sm" className="group-hover:border-cobalt/40">
                <Link to={to}>
                  {action} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
