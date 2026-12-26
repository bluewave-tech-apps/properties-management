import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { writeLocaleCookie } from '@/core/i18n/locale-cookie'
import { DEFAULT_LOCALE } from '@/core/i18n/types'
import type { AppLocale } from '@/core/i18n/types'

export type ThemeMode = 'light' | 'dark' | 'system'

export interface AdminUiState {
  // Existing table/filter state (ephemeral)
  propertyPage: number
  propertyPageSize: number
  propertySearch: string
  customerPage: number
  customerSearch: string
  sidebarOpen: boolean

  // Persisted design system & navigation preferences
  locale: AppLocale
  theme: ThemeMode
  sidebarCollapsed: boolean
  expandedMenuIds: string[]
  pinnedRoutes: string[]

  // Ephemeral overlays
  commandPaletteOpen: boolean

  // Actions
  setPropertyPage: (v: number) => void
  setPropertyPageSize: (v: number) => void
  setPropertySearch: (v: string) => void
  setCustomerPage: (v: number) => void
  setCustomerSearch: (v: string) => void
  setSidebarOpen: (v: boolean) => void
  setLocale: (v: AppLocale) => void
  setTheme: (v: ThemeMode) => void
  cycleTheme: () => void
  setSidebarCollapsed: (v: boolean) => void
  toggleSidebarCollapsed: () => void
  toggleMenuId: (id: string) => void
  ensureMenuIdsExpanded: (ids: string[]) => void
  setExpandedMenuIds: (ids: string[]) => void
  togglePinnedRoute: (to: string) => void
  setCommandPaletteOpen: (v: boolean) => void
}

const DEFAULT_EXPANDED_IDS = ['group-pm', 'group-pm-portfolio']
const DEFAULT_PINNED_ROUTES = ['/admin', '/admin/properties', '/admin/owners']

export const UI_STORAGE_KEY = 'pm-ui-preferences'

const safeStorage = createJSONStorage(() => {
  if (typeof window === 'undefined') {
    return {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    }
  }
  return window.localStorage
})

export const useAdminUiStore = create<AdminUiState>()(
  persist(
    (set, get) => ({
      propertyPage: 1,
      propertyPageSize: 10,
      propertySearch: '',
      customerPage: 1,
      customerSearch: '',
      sidebarOpen: false,

      locale: DEFAULT_LOCALE,
      theme: 'light',
      sidebarCollapsed: false,
      expandedMenuIds: DEFAULT_EXPANDED_IDS,
      pinnedRoutes: DEFAULT_PINNED_ROUTES,

      commandPaletteOpen: false,

      setPropertyPage: (propertyPage) => set({ propertyPage }),
      setPropertyPageSize: (propertyPageSize) => set({ propertyPageSize, propertyPage: 1 }),
      setPropertySearch: (propertySearch) => set({ propertySearch, propertyPage: 1 }),
      setCustomerPage: (customerPage) => set({ customerPage }),
      setCustomerSearch: (customerSearch) => set({ customerSearch, customerPage: 1 }),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      setLocale: (locale) => {
        writeLocaleCookie(locale)
        set({ locale })
      },

      setTheme: (theme) => set({ theme }),
      cycleTheme: () => {
        const current = get().theme
        const next: ThemeMode = current === 'light' ? 'dark' : current === 'dark' ? 'system' : 'light'
        set({ theme: next })
      },

      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleSidebarCollapsed: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

      toggleMenuId: (id) =>
        set((s) => {
          const exists = s.expandedMenuIds.includes(id)
          return {
            expandedMenuIds: exists
              ? s.expandedMenuIds.filter((x) => x !== id)
              : [...s.expandedMenuIds, id],
          }
        }),
      ensureMenuIdsExpanded: (ids) =>
        set((s) => {
          const missing = ids.filter((id) => !s.expandedMenuIds.includes(id))
          if (missing.length === 0) return s
          return { expandedMenuIds: [...s.expandedMenuIds, ...missing] }
        }),
      setExpandedMenuIds: (expandedMenuIds) => set({ expandedMenuIds }),

      togglePinnedRoute: (to) =>
        set((s) => {
          const exists = s.pinnedRoutes.includes(to)
          return {
            pinnedRoutes: exists
              ? s.pinnedRoutes.filter((r) => r !== to)
              : [...s.pinnedRoutes, to],
          }
        }),

      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
    }),
    {
      name: UI_STORAGE_KEY,
      storage: safeStorage,
      partialize: (state) => ({
        locale: state.locale,
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
        expandedMenuIds: state.expandedMenuIds,
        pinnedRoutes: state.pinnedRoutes,
      }),
    },
  ),
)
