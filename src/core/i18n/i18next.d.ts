import 'i18next'
import type common from './locales/en/common.json'
import type nav from './locales/en/nav.json'
import type publicNs from './locales/en/public.json'
import type admin from './locales/en/admin.json'
import type properties from './locales/en/properties.json'
import type owners from './locales/en/owners.json'
import type org from './locales/en/org.json'
import type employees from './locales/en/employees.json'
import type rbac from './locales/en/rbac.json'
import type governance from './locales/en/governance.json'
import type validation from './locales/en/validation.json'
import type errors from './locales/en/errors.json'

declare module 'i18next' {
  interface ResourceNamespaceMap {
    common: typeof common
    nav: typeof nav
    public: typeof publicNs
    admin: typeof admin
    properties: typeof properties
    owners: typeof owners
    org: typeof org
    employees: typeof employees
    rbac: typeof rbac
    governance: typeof governance
    validation: typeof validation
    errors: typeof errors
  }

  interface CustomTypeOptions {
    defaultNS: 'common'
    strictInterpolationChecks: true
  }
}
