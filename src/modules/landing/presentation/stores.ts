import { create } from 'zustand'
import type { ListingType, PropertyStatus, PropertyType } from '@/modules/properties/domain'

export interface PropertyFilterState {
  listingType?: ListingType
  status?: PropertyStatus
  type?: PropertyType
  city: string
  q: string
  page: number
  setListingType: (v?: ListingType) => void
  setStatus: (v?: PropertyStatus) => void
  setType: (v?: PropertyType) => void
  setCity: (v: string) => void
  setQ: (v: string) => void
  setPage: (v: number) => void
  reset: () => void
}

const initial = { listingType: undefined, status: undefined, type: undefined, city: '', q: '', page: 1 }

export const usePropertyFiltersStore = create<PropertyFilterState>((set) => ({
  ...initial,
  setListingType: (listingType) => set({ listingType, page: 1 }),
  setStatus: (status) => set({ status, page: 1 }),
  setType: (type) => set({ type, page: 1 }),
  setCity: (city) => set({ city, page: 1 }),
  setQ: (q) => set({ q, page: 1 }),
  setPage: (page) => set({ page }),
  reset: () => set({ ...initial }),
}))
