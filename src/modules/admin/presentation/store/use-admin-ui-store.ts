import { create } from 'zustand'

export interface AdminUiState {
  propertyPage: number
  propertyPageSize: number
  propertySearch: string
  customerPage: number
  customerSearch: string
  sidebarOpen: boolean
  locale: 'EN' | 'AR'
  setPropertyPage: (v: number) => void
  setPropertyPageSize: (v: number) => void
  setPropertySearch: (v: string) => void
  setCustomerPage: (v: number) => void
  setCustomerSearch: (v: string) => void
  setSidebarOpen: (v: boolean) => void
  setLocale: (v: 'EN' | 'AR') => void
}

export const useAdminUiStore = create<AdminUiState>((set) => ({
  propertyPage: 1,
  propertyPageSize: 10,
  propertySearch: '',
  customerPage: 1,
  customerSearch: '',
  sidebarOpen: false,
  locale: 'EN',
  setPropertyPage: (propertyPage) => set({ propertyPage }),
  setPropertyPageSize: (propertyPageSize) => set({ propertyPageSize, propertyPage: 1 }),
  setPropertySearch: (propertySearch) => set({ propertySearch, propertyPage: 1 }),
  setCustomerPage: (customerPage) => set({ customerPage }),
  setCustomerSearch: (customerSearch) => set({ customerSearch, customerPage: 1 }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setLocale: (locale) => set({ locale }),
}))
