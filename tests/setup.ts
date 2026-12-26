import '@testing-library/jest-dom/vitest'
import i18n from '@/core/i18n/config'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

// Keep existing English component assertions deterministic; AR/RTL tests explicitly switch to 'ar'/'AR'.
void i18n.changeLanguage('en')
useAdminUiStore.setState({ locale: 'EN' })
