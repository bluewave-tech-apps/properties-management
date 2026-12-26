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
  // Property Management Module
  pmDashboard: (companyId: string | null) => ['pm', 'dashboard', companyId] as const,
  pmSettings: (companyId: string | null) => ['pm', 'settings', companyId] as const,
  pmTypes: (companyId: string | null) => ['pm', 'types', companyId] as const,
  pmProperties: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['pm', 'properties', companyId, filters ?? {}] as const,
  pmProperty: (id: string) => ['pm', 'property', id] as const,
  pmOwners: (companyId: string | null) => ['pm', 'owners', companyId] as const,
  pmBuildings: (companyId: string | null, propertyId?: string | null) =>
    ['pm', 'buildings', companyId, propertyId ?? 'all'] as const,
  pmBuilding: (id: string) => ['pm', 'building', id] as const,
  pmFloors: (companyId: string | null, buildingId?: string | null) =>
    ['pm', 'floors', companyId, buildingId ?? 'all'] as const,
  pmFloor: (id: string) => ['pm', 'floor', id] as const,
  pmUnits: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['pm', 'units', companyId, filters ?? {}] as const,
  pmUnit: (id: string) => ['pm', 'unit', id] as const,
  pmTransformations: (companyId: string | null, propertyId?: string | null) =>
    ['pm', 'transformations', companyId, propertyId ?? 'all'] as const,
  pmClassifications: (companyId: string | null) => ['pm', 'classifications', companyId] as const,
  pmFeatures: (companyId: string | null) => ['pm', 'features', companyId] as const,
  pmAmenities: (companyId: string | null) => ['pm', 'amenities', companyId] as const,
  pmDocumentTypes: (companyId: string | null) => ['pm', 'doc-types', companyId] as const,
  pmDocuments: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['pm', 'documents', companyId, filters ?? {}] as const,
  pmMediaCategories: (companyId: string | null) => ['pm', 'media-cats', companyId] as const,
  pmMedia: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['pm', 'media', companyId, filters ?? {}] as const,
  pmValuations: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['pm', 'valuations', companyId, filters ?? {}] as const,
  pmValuation: (id: string) => ['pm', 'valuation', id] as const,
  pmAgreements: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['pm', 'agreements', companyId, filters ?? {}] as const,
  pmAgreement: (id: string) => ['pm', 'agreement', id] as const,
  // Owners & Ownership Management Module
  ownersDashboard: (companyId: string | null) => ['owners', 'dashboard', companyId] as const,
  ownersEntityTypes: (companyId: string | null) => ['owners', 'entity-types', companyId] as const,
  ownersList: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['owners', 'list', companyId, filters ?? {}] as const,
  ownerDetail: (id: string) => ['owners', 'detail', id] as const,
  ownershipRegistry: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['owners', 'registry', companyId, filters ?? {}] as const,
  jointGroups: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['owners', 'joint-groups', companyId, filters ?? {}] as const,
  jointGroupDetail: (id: string) => ['owners', 'joint-group', id] as const,
  ownershipDisputes: (companyId: string | null) => ['owners', 'disputes', companyId] as const,
  ownershipTransfers: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['owners', 'transfers', companyId, filters ?? {}] as const,
  ownershipTransferDetail: (id: string) => ['owners', 'transfer', id] as const,
  ownerAgreements: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['owners', 'agreements', companyId, filters ?? {}] as const,
  ownerAgreementDetail: (id: string) => ['owners', 'agreement', id] as const,
  ownerFinancials: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['owners', 'financials', companyId, filters ?? {}] as const,
  ownerLedger: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['owners', 'ledger', companyId, filters ?? {}] as const,
  ownerEntitlements: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['owners', 'entitlements', companyId, filters ?? {}] as const,
  ownerStatements: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['owners', 'statements', companyId, filters ?? {}] as const,
  ownerStatementDetail: (id: string) => ['owners', 'statement', id] as const,
  ownerPayouts: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['owners', 'payouts', companyId, filters ?? {}] as const,
  ownerDocuments: (companyId: string | null, filters?: Record<string, unknown>) =>
    ['owners', 'documents', companyId, filters ?? {}] as const,
  ownersReports: (companyId: string | null, reportType: string) =>
    ['owners', 'reports', companyId, reportType] as const,
} as const
