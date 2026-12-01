export interface PageRequest {
  readonly page: number // 1-based
  readonly pageSize: number
}

export interface Page<T> {
  readonly items: readonly T[]
  readonly total: number
  readonly page: number
  readonly pageSize: number
  readonly totalPages: number
  readonly hasNext: boolean
  readonly hasPrev: boolean
}

export const DEFAULT_PAGE_SIZE = 12

export function normalizePageRequest(input: Partial<PageRequest> = {}): PageRequest {
  const page = Number.isFinite(input.page) && (input.page ?? 0) >= 1 ? Math.floor(input.page!) : 1
  const pageSize =
    Number.isFinite(input.pageSize) && (input.pageSize ?? 0) >= 1
      ? Math.min(Math.floor(input.pageSize!), 100)
      : DEFAULT_PAGE_SIZE
  return { page, pageSize }
}

export function toPage<T>(items: readonly T[], total: number, req: PageRequest): Page<T> {
  const totalPages = Math.max(1, Math.ceil(total / req.pageSize))
  return {
    items,
    total,
    page: req.page,
    pageSize: req.pageSize,
    totalPages,
    hasNext: req.page < totalPages,
    hasPrev: req.page > 1,
  }
}

export function pageOffset(req: PageRequest): number {
  return (req.page - 1) * req.pageSize
}
