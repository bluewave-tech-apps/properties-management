import { describe, it, expect } from 'vitest'
import { normalizePageRequest, toPage, pageOffset, DEFAULT_PAGE_SIZE } from './pagination'

describe('pagination', () => {
  it('normalizePageRequest defaults', () => {
    expect(normalizePageRequest()).toEqual({ page: 1, pageSize: DEFAULT_PAGE_SIZE })
  })
  it('normalizePageRequest rejects invalid', () => {
    expect(normalizePageRequest({ page: 0, pageSize: -3 })).toEqual({
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
    })
  })
  it('normalizePageRequest caps pageSize at 100', () => {
    expect(normalizePageRequest({ page: 2, pageSize: 1000 }).pageSize).toBe(100)
  })
  it('toPage computes totals', () => {
    const p = toPage([1, 2], 25, { page: 1, pageSize: 12 })
    expect(p.totalPages).toBe(3)
    expect(p.hasNext).toBe(true)
    expect(p.hasPrev).toBe(false)
  })
  it('pageOffset', () => {
    expect(pageOffset({ page: 3, pageSize: 10 })).toBe(20)
  })
  it('empty total yields 1 page', () => {
    expect(toPage([], 0, { page: 1, pageSize: 12 }).totalPages).toBe(1)
  })
})
