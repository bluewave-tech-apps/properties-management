import { useEffect } from 'react'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

/**
 * Updates `document.title` dynamically whenever locale or title changes,
 * so switching AR <-> EN updates the browser tab title immediately.
 */
export function useLocalizedDocumentTitle(title: string): void {
  const locale = useAdminUiStore((s) => s.locale)
  useEffect(() => {
    if (typeof document !== 'undefined' && title) {
      document.title = title
    }
  }, [title, locale])
}
