export const queryKeys = {
  landingStats: ['landing', 'stats'] as const,
  featuredProperties: (limit: number) => ['properties', 'featured', limit] as const,
  properties: (filters: Record<string, unknown>, page: { page: number; pageSize: number }) =>
    ['properties', 'list', filters, page] as const,
  property: (id: string) => ['properties', 'detail', id] as const,
  customers: (filters: Record<string, unknown>, page: { page: number; pageSize: number }) =>
    ['customers', 'list', filters, page] as const,
  customerCount: ['customers', 'count'] as const,
} as const
