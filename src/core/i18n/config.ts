import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { DEFAULT_HTML_LANG, getDirection, I18N_NAMESPACES, toHtmlLang } from './types'
import type { AppLocale, HtmlLang } from './types'

import enCommon from './locales/en/common.json'
import enNav from './locales/en/nav.json'
import enPublic from './locales/en/public.json'
import enAdmin from './locales/en/admin.json'
import enProperties from './locales/en/properties.json'
import enOwners from './locales/en/owners.json'
import enOrg from './locales/en/org.json'
import enEmployees from './locales/en/employees.json'
import enRbac from './locales/en/rbac.json'
import enGovernance from './locales/en/governance.json'
import enValidation from './locales/en/validation.json'
import enErrors from './locales/en/errors.json'

import arCommon from './locales/ar/common.json'
import arNav from './locales/ar/nav.json'
import arPublic from './locales/ar/public.json'
import arAdmin from './locales/ar/admin.json'
import arProperties from './locales/ar/properties.json'
import arOwners from './locales/ar/owners.json'
import arOrg from './locales/ar/org.json'
import arEmployees from './locales/ar/employees.json'
import arRbac from './locales/ar/rbac.json'
import arGovernance from './locales/ar/governance.json'
import arValidation from './locales/ar/validation.json'
import arErrors from './locales/ar/errors.json'

export const resources = {
  en: {
    common: enCommon,
    nav: enNav,
    public: enPublic,
    admin: enAdmin,
    properties: enProperties,
    owners: enOwners,
    org: enOrg,
    employees: enEmployees,
    rbac: enRbac,
    governance: enGovernance,
    validation: enValidation,
    errors: enErrors,
  },
  ar: {
    common: arCommon,
    nav: arNav,
    public: arPublic,
    admin: arAdmin,
    properties: arProperties,
    owners: arOwners,
    org: arOrg,
    employees: arEmployees,
    rbac: arRbac,
    governance: arGovernance,
    validation: arValidation,
    errors: arErrors,
  },
} as const

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources,
    ns: [...I18N_NAMESPACES],
    defaultNS: 'common',
    lng: DEFAULT_HTML_LANG,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  })
}

export function setI18nLanguage(locale: AppLocale | HtmlLang | string): void {
  const lang = toHtmlLang(locale)
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang
    document.documentElement.dir = getDirection(lang)
  }
  if (i18n.language !== lang) {
    void i18n.changeLanguage(lang)
  }
}

export { getDirection }
export default i18n
