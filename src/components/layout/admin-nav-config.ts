import type { ComponentType } from 'react'
import {
  Bell,
  Briefcase,
  Building2,
  Calculator,
  ClipboardCheck,
  FileBarChart2,
  FileSignature,
  FileText,
  FolderKanban,
  GitBranch,
  Home,
  Images,
  KeyRound,
  Landmark,
  Layers,
  LayoutDashboard,
  Network,
  PieChart,
  Plus,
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
} from 'lucide-react'
import { hasClientPermission } from '@/components/ui/permission-gate'

export type NavAccent = 'yellow' | 'cobalt' | 'teal' | 'rose' | 'ember'

export interface NavNode {
  id: string
  labelKey: string
  icon: ComponentType<{ className?: string }>
  to?: string
  permission?: string
  exact?: boolean
  accent?: NavAccent
  showUnreadBadge?: boolean
  keywords?: string[]
  children?: NavNode[]
}

export interface FlattenedNavLink {
  id: string
  to: string
  labelKey: string
  icon: ComponentType<{ className?: string }>
  exact?: boolean
  accent?: NavAccent
  showUnreadBadge?: boolean
  trailKeys: string[]
  keywords?: string[]
}

export const ADMIN_NAV_TREE: NavNode[] = [
  {
    id: 'group-workspace',
    labelKey: 'nav.groupWorkspace',
    icon: LayoutDashboard,
    accent: 'yellow',
    children: [
      {
        id: 'dashboard',
        to: '/admin',
        labelKey: 'nav.dashboard',
        icon: LayoutDashboard,
        exact: true,
        accent: 'yellow',
        keywords: ['home', 'overview', 'stats', 'main'],
      },
      {
        id: 'customers',
        to: '/admin/customers',
        labelKey: 'nav.customers',
        icon: Users,
        permission: 'customers.customer.view',
        accent: 'cobalt',
        keywords: ['clients', 'leads', 'buyers', 'tenants'],
      },
    ],
  },
  {
    id: 'group-pm',
    labelKey: 'nav.groupPropertyMgmt',
    icon: Home,
    accent: 'cobalt',
    children: [
      {
        id: 'pm-dashboard',
        to: '/admin/properties/dashboard',
        labelKey: 'nav.pmDashboard',
        icon: LayoutDashboard,
        permission: 'properties.property.view',
        keywords: ['portfolio overview', 'kpi'],
      },
      {
        id: 'group-pm-portfolio',
        labelKey: 'nav.subPortfolio',
        icon: FolderKanban,
        children: [
          {
            id: 'pm-properties',
            to: '/admin/properties',
            labelKey: 'nav.pmProperties',
            icon: Home,
            exact: true,
            permission: 'properties.property.view',
            keywords: ['listings', 'assets', 'real estate'],
          },
          {
            id: 'pm-add-property',
            to: '/admin/properties/new',
            labelKey: 'nav.addProperty',
            icon: Plus,
            permission: 'properties.property.view',
            keywords: ['create listing', 'new property'],
          },
          {
            id: 'pm-valuations',
            to: '/admin/properties/valuations',
            labelKey: 'nav.pmValuations',
            icon: Calculator,
            permission: 'properties.valuation.view',
            keywords: ['appraisal', 'price', 'market value'],
          },
          {
            id: 'pm-agreements',
            to: '/admin/properties/agreements',
            labelKey: 'nav.pmAgreements',
            icon: FileSignature,
            permission: 'properties.agreement.view',
            keywords: ['contracts', 'leases', 'management'],
          },
        ],
      },
      {
        id: 'group-pm-structure',
        labelKey: 'nav.subStructure',
        icon: Building2,
        children: [
          {
            id: 'pm-buildings',
            to: '/admin/properties/buildings',
            labelKey: 'nav.pmBuildings',
            icon: Building2,
            permission: 'properties.building.view',
            keywords: ['towers', 'complexes'],
          },
          {
            id: 'pm-floors',
            to: '/admin/properties/floors',
            labelKey: 'nav.pmFloors',
            icon: Layers,
            permission: 'properties.floor.view',
            keywords: ['levels', 'storeys'],
          },
          {
            id: 'pm-units',
            to: '/admin/properties/units',
            labelKey: 'nav.pmUnits',
            icon: Home,
            permission: 'properties.unit.view',
            keywords: ['apartments', 'offices', 'shops'],
          },
          {
            id: 'pm-transformations',
            to: '/admin/properties/transformations',
            labelKey: 'nav.pmTransformations',
            icon: Shuffle,
            permission: 'properties.unit.view',
            keywords: ['split', 'merge', 'combine'],
          },
        ],
      },
      {
        id: 'group-pm-catalog',
        labelKey: 'nav.subCatalog',
        icon: Sparkles,
        children: [
          {
            id: 'pm-types',
            to: '/admin/properties/types',
            labelKey: 'nav.pmTypes',
            icon: Tags,
            permission: 'properties.type.view',
          },
          {
            id: 'pm-classifications',
            to: '/admin/properties/classifications',
            labelKey: 'nav.pmClassifications',
            icon: Network,
            permission: 'properties.classification.view',
          },
          {
            id: 'pm-features',
            to: '/admin/properties/features',
            labelKey: 'nav.pmFeatures',
            icon: Sparkles,
            permission: 'properties.feature.view',
          },
          {
            id: 'pm-amenities',
            to: '/admin/properties/amenities',
            labelKey: 'nav.pmAmenities',
            icon: Sparkles,
            permission: 'properties.amenity.view',
          },
          {
            id: 'pm-documents',
            to: '/admin/properties/documents',
            labelKey: 'nav.pmDocuments',
            icon: FileText,
            permission: 'properties.document.view',
            keywords: ['files', 'deeds', 'pdf'],
          },
          {
            id: 'pm-media',
            to: '/admin/properties/media',
            labelKey: 'nav.pmMedia',
            icon: Images,
            permission: 'properties.media.view',
            keywords: ['photos', 'gallery', 'images'],
          },
        ],
      },
      {
        id: 'pm-owners',
        to: '/admin/properties/owners',
        labelKey: 'nav.pmOwners',
        icon: UserCheck,
        permission: 'properties.owner.view',
      },
      {
        id: 'pm-settings',
        to: '/admin/properties/settings',
        labelKey: 'nav.pmSettings',
        icon: Settings,
        permission: 'organization.company.settings',
      },
    ],
  },
  {
    id: 'group-owners',
    labelKey: 'nav.groupOwners',
    icon: UserCheck,
    accent: 'teal',
    children: [
      {
        id: 'owners-dashboard',
        to: '/admin/owners/dashboard',
        labelKey: 'nav.ownersDashboard',
        icon: LayoutDashboard,
        permission: 'owners.dashboard.view',
      },
      {
        id: 'group-owners-ops',
        labelKey: 'nav.subOwnershipOps',
        icon: PieChart,
        children: [
          {
            id: 'owners-list',
            to: '/admin/owners',
            labelKey: 'nav.ownersList',
            icon: UserCheck,
            exact: true,
            permission: 'owners.owner.view',
          },
          {
            id: 'owners-registry',
            to: '/admin/owners/registry',
            labelKey: 'nav.ownersRegistry',
            icon: PieChart,
            permission: 'owners.share.view',
            keywords: ['shares', 'equity', 'percentages'],
          },
          {
            id: 'owners-joint-groups',
            to: '/admin/owners/joint-groups',
            labelKey: 'nav.ownersJointGroups',
            icon: UsersRound,
            permission: 'owners.joint_group.view',
          },
          {
            id: 'owners-transfers',
            to: '/admin/owners/transfers',
            labelKey: 'nav.ownersTransfers',
            icon: Shuffle,
            permission: 'owners.transfer.view',
          },
        ],
      },
      {
        id: 'group-owners-finance',
        labelKey: 'nav.subFinancialsLegal',
        icon: Wallet,
        children: [
          {
            id: 'owners-agreements',
            to: '/admin/owners/agreements',
            labelKey: 'nav.ownersAgreements',
            icon: FileSignature,
            permission: 'owners.agreement.view',
          },
          {
            id: 'owners-financials',
            to: '/admin/owners/financials',
            labelKey: 'nav.ownersFinancials',
            icon: Landmark,
            permission: 'owners.financial.view',
          },
          {
            id: 'owners-payouts',
            to: '/admin/owners/payouts',
            labelKey: 'nav.ownersPayouts',
            icon: Wallet,
            permission: 'owners.payout.view',
          },
          {
            id: 'owners-documents',
            to: '/admin/owners/documents',
            labelKey: 'nav.ownersDocuments',
            icon: FileText,
            permission: 'owners.document.view',
          },
          {
            id: 'owners-reports',
            to: '/admin/owners/reports',
            labelKey: 'nav.ownersReports',
            icon: FileBarChart2,
            permission: 'owners.report.view',
          },
        ],
      },
    ],
  },
  {
    id: 'group-org',
    labelKey: 'nav.groupOrganization',
    icon: Building2,
    accent: 'rose',
    children: [
      {
        id: 'org-dashboard',
        to: '/admin/organization',
        labelKey: 'nav.orgDashboard',
        icon: LayoutDashboard,
        exact: true,
        permission: 'organization.dashboard.view',
      },
      {
        id: 'group-org-hierarchy',
        labelKey: 'nav.subOrgHierarchy',
        icon: Network,
        children: [
          {
            id: 'org-companies',
            to: '/admin/organization/companies',
            labelKey: 'nav.companies',
            icon: Building2,
            permission: 'organization.company.view',
          },
          {
            id: 'org-branches',
            to: '/admin/organization/branches',
            labelKey: 'nav.branches',
            icon: GitBranch,
            permission: 'organization.branch.view',
          },
          {
            id: 'org-departments',
            to: '/admin/organization/departments',
            labelKey: 'nav.departments',
            icon: Layers,
            permission: 'organization.department.view',
          },
          {
            id: 'org-teams',
            to: '/admin/teams',
            labelKey: 'nav.teams',
            icon: UsersRound,
            permission: 'organization.team.view',
          },
          {
            id: 'org-chart',
            to: '/admin/organization/org-chart',
            labelKey: 'nav.orgChart',
            icon: Network,
            permission: 'organization.orgchart.view',
          },
        ],
      },
    ],
  },
  {
    id: 'group-people-access',
    labelKey: 'nav.groupPeopleAccess',
    icon: ShieldCheck,
    accent: 'cobalt',
    children: [
      {
        id: 'group-staff',
        labelKey: 'nav.subStaffIdentity',
        icon: Users,
        children: [
          {
            id: 'employees',
            to: '/admin/employees',
            labelKey: 'nav.employees',
            icon: Users,
            permission: 'employees.employee.view',
          },
          {
            id: 'users',
            to: '/admin/users',
            labelKey: 'nav.users',
            icon: UserCog,
            permission: 'identity.user.view',
          },
          {
            id: 'assignments',
            to: '/admin/assignments',
            labelKey: 'nav.assignments',
            icon: Briefcase,
            permission: 'staff_assignments.assignment.view',
          },
        ],
      },
      {
        id: 'group-rbac',
        labelKey: 'nav.subAccessControl',
        icon: ShieldCheck,
        children: [
          {
            id: 'rbac-roles',
            to: '/admin/rbac',
            labelKey: 'nav.roles',
            icon: ShieldCheck,
            exact: true,
            permission: 'rbac.role.view',
          },
          {
            id: 'rbac-permissions',
            to: '/admin/rbac/permissions',
            labelKey: 'nav.permissions',
            icon: KeyRound,
            permission: 'rbac.permission.view',
          },
          {
            id: 'rbac-assignments',
            to: '/admin/rbac/assignments',
            labelKey: 'nav.roleAssignments',
            icon: UserCog,
            permission: 'rbac.role.view',
          },
          {
            id: 'rbac-effective',
            to: '/admin/rbac/effective',
            labelKey: 'nav.effectivePermissions',
            icon: ShieldCheck,
            permission: 'rbac.effective_permissions.view',
          },
          {
            id: 'rbac-compare',
            to: '/admin/rbac/compare',
            labelKey: 'nav.compareRoles',
            icon: Layers,
            permission: 'rbac.role.compare',
          },
          {
            id: 'data-scopes',
            to: '/admin/scopes',
            labelKey: 'nav.scopes',
            icon: Layers,
            permission: 'data_scopes.scope.view',
          },
        ],
      },
    ],
  },
  {
    id: 'group-governance',
    labelKey: 'nav.groupGovernance',
    icon: ClipboardCheck,
    accent: 'ember',
    children: [
      {
        id: 'approvals',
        to: '/admin/approvals',
        labelKey: 'nav.approvals',
        icon: ClipboardCheck,
        permission: 'approvals.request.view',
      },
      {
        id: 'audit-logs',
        to: '/admin/audit-logs',
        labelKey: 'nav.auditLogs',
        icon: ScrollText,
        permission: 'audit.log.view',
      },
      {
        id: 'notifications',
        to: '/admin/notifications',
        labelKey: 'nav.notifications',
        icon: Bell,
        showUnreadBadge: true,
      },
    ],
  },
]

export const ACCENT_BADGE_CLASSES: Record<NavAccent, string> = {
  yellow: 'bg-canary-soft text-tint-butter-ink dark:text-canary',
  cobalt: 'bg-cobalt-soft text-cobalt-ink',
  teal: 'bg-tint-teal text-tint-teal-ink',
  rose: 'bg-tint-rose text-tint-rose-ink',
  ember: 'bg-ember-soft text-ember-ink',
}

type PermUser = Parameters<typeof hasClientPermission>[0]

export function filterNavByPermission(nodes: NavNode[], user: PermUser): NavNode[] {
  const result: NavNode[] = []
  for (const node of nodes) {
    if (node.permission && !hasClientPermission(user, node.permission)) {
      continue
    }
    if (node.children) {
      const filteredChildren = filterNavByPermission(node.children, user)
      if (filteredChildren.length === 0) continue
      result.push({ ...node, children: filteredChildren })
    } else {
      result.push(node)
    }
  }
  return result
}

export function flattenNavLinks(nodes: NavNode[], trailKeys: string[] = []): FlattenedNavLink[] {
  const out: FlattenedNavLink[] = []
  for (const node of nodes) {
    const nextTrail = [...trailKeys, node.labelKey]
    if (node.to) {
      out.push({
        id: node.id,
        to: node.to,
        labelKey: node.labelKey,
        icon: node.icon,
        exact: node.exact,
        accent: node.accent,
        showUnreadBadge: node.showUnreadBadge,
        trailKeys: nextTrail,
        keywords: node.keywords,
      })
    }
    if (node.children) {
      out.push(...flattenNavLinks(node.children, nextTrail))
    }
  }
  return out
}

export function isRouteActive(pathname: string, to: string, exact?: boolean): boolean {
  const cleanPath = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  const cleanTo = to.length > 1 && to.endsWith('/') ? to.slice(0, -1) : to
  if (exact) return cleanPath === cleanTo
  return cleanPath === cleanTo || cleanPath.startsWith(`${cleanTo}/`)
}

export function findActiveTrail(
  nodes: NavNode[],
  pathname: string,
): { ancestorIds: string[]; breadcrumbs: Array<{ id: string; labelKey: string; to?: string }> } {
  let bestLength = -1
  let bestAncestors: string[] = []
  let bestBreadcrumbs: Array<{ id: string; labelKey: string; to?: string }> = []

  function walk(
    list: NavNode[],
    ancestors: string[],
    crumbs: Array<{ id: string; labelKey: string; to?: string }>,
  ) {
    for (const node of list) {
      const nextCrumbs = [...crumbs, { id: node.id, labelKey: node.labelKey, to: node.to }]
      if (node.to && isRouteActive(pathname, node.to, node.exact)) {
        const matchLen = node.exact ? node.to.length + 1000 : node.to.length
        if (matchLen > bestLength) {
          bestLength = matchLen
          bestAncestors = ancestors
          bestBreadcrumbs = nextCrumbs
        }
      }
      if (node.children) {
        walk(node.children, [...ancestors, node.id], nextCrumbs)
      }
    }
  }

  walk(nodes, [], [])
  return { ancestorIds: bestAncestors, breadcrumbs: bestBreadcrumbs }
}

export function filterNavByQuery(
  nodes: NavNode[],
  rawQuery: string,
  t: (key: string) => string,
): { filtered: NavNode[]; expandIds: string[] } {
  const q = rawQuery.trim().toLowerCase()
  if (!q) return { filtered: nodes, expandIds: [] }

  const expandIds = new Set<string>()

  function matches(node: NavNode): boolean {
    const label = t(node.labelKey).toLowerCase()
    if (label.includes(q)) return true
    if (node.to && node.to.toLowerCase().includes(q)) return true
    if (node.keywords?.some((k) => k.toLowerCase().includes(q))) return true
    return false
  }

  function walk(list: NavNode[]): NavNode[] {
    const out: NavNode[] = []
    for (const node of list) {
      const selfMatches = matches(node)
      if (node.children) {
        const childMatches = walk(node.children)
        if (selfMatches || childMatches.length > 0) {
          expandIds.add(node.id)
          out.push({
            ...node,
            children: selfMatches && childMatches.length === 0 ? node.children : childMatches,
          })
        }
      } else if (selfMatches) {
        out.push(node)
      }
    }
    return out
  }

  return { filtered: walk(nodes), expandIds: Array.from(expandIds) }
}
