export const queryKeys = {
  landingStats: ['landing', 'stats'] as const,
  featuredProperties: (limit: number) => ['properties', 'featured', limit] as const,
  properties: (filters: Record<string, unknown>, page: { page: number; pageSize: number }) =>
    ['properties', 'list', filters, page] as const,
  property: (id: string) => ['properties', 'detail', id] as const,
  customers: (filters: Record<string, unknown>, page: { page: number; pageSize: number }) =>
    ['customers', 'list', filters, page] as const,
  customerCount: ['customers', 'count'] as const,
  session: ['auth', 'session'] as const,
  lookups: ['org', 'lookups'] as const,
  orgDashboard: (companyId: string | null) => ['org', 'dashboard', companyId] as const,
  companies: (filters?: Record<string, unknown>) => ['org', 'companies', filters ?? {}] as const,
  company: (id: string) => ['org', 'company', id] as const,
  branches: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['org', 'branches', companyId, filters ?? {}] as const,
  branch: (id: string) => ['org', 'branch', id] as const,
  departments: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['org', 'departments', companyId, filters ?? {}] as const,
  departmentTree: (companyId: string | null) => ['org', 'departments', 'tree', companyId] as const,
  department: (id: string) => ['org', 'department', id] as const,
  teams: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['org', 'teams', companyId, filters ?? {}] as const,
  team: (id: string) => ['org', 'team', id] as const,
  employees: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['employees', 'list', companyId, filters ?? {}] as const,
  employee: (id: string) => ['employees', 'detail', id] as const,
  users: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['identity', 'users', companyId, filters ?? {}] as const,
  user: (id: string) => ['identity', 'user', id] as const,
  invitations: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['identity', 'invitations', companyId, filters ?? {}] as const,
  roles: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['rbac', 'roles', companyId, filters ?? {}] as const,
  role: (id: string) => ['rbac', 'role', id] as const,
  permissions: () => ['rbac', 'permissions'] as const,
  roleAssignments: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['rbac', 'assignments', companyId, filters ?? {}] as const,
  overrides: (userId: string | null, companyId: string | null) =>
    ['rbac', 'overrides', userId, companyId] as const,
  effectivePermissions: (userId: string | null, companyId: string | null) =>
    ['rbac', 'effective', userId, companyId] as const,
  dataScopes: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['scopes', 'list', companyId, filters ?? {}] as const,
  effectiveScopes: (userId: string | null, companyId: string | null) =>
    ['scopes', 'effective', userId, companyId] as const,
  portfolios: (companyId: string | null) => ['staff', 'portfolios', companyId] as const,
  staffAssignments: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['staff', 'assignments', companyId, filters ?? {}] as const,
  workload: (companyId: string | null) => ['staff', 'workload', companyId] as const,
  approvals: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['approvals', 'list', companyId, filters ?? {}] as const,
  auditLogs: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['audit', 'logs', companyId, filters ?? {}] as const,
  notifications: (unreadOnly?: boolean) => ['notifications', unreadOnly ?? false] as const,
} as const
