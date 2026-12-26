import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18n, { resources } from './config'
import {
  formatCurrency,
  formatDate,
  formatInteger,
  formatPercent,
  getIntlLocale,
  pickLocalized,
  pickLocalizedField,
  translateError,
} from './format'
import { I18N_NAMESPACES } from './types'
import { StatusBadge } from '@/components/ui/status-badge'
import { LocaleToggle } from '@/components/ui/locale-toggle'
import { ContactForm } from '@/modules/landing/presentation/contact-form'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

type JsonTree = Record<string, unknown>

function flattenLeaves(obj: JsonTree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>()
  for (const [key, value] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [childKey, childVal] of flattenLeaves(value as JsonTree, full)) {
        out.set(childKey, childVal)
      }
    } else {
      out.set(full, typeof value === 'string' ? value : String(value))
    }
  }
  return out
}

function extractPlaceholders(value: string): string[] {
  const matches = value.match(/\{\{[^}]+\}\}/g) ?? []
  return matches.map((m) => m.trim()).sort()
}

describe('i18n namespace parity & integrity', () => {
  for (const ns of I18N_NAMESPACES) {
    it(`keeps exact EN/AR key parity, interpolation parity, and non-empty values for "${ns}"`, () => {
      const enLeaves = flattenLeaves(resources.en[ns] as unknown as JsonTree)
      const arLeaves = flattenLeaves(resources.ar[ns] as unknown as JsonTree)

      const missingInAr = [...enLeaves.keys()].filter((k) => !arLeaves.has(k))
      const extraInAr = [...arLeaves.keys()].filter((k) => !enLeaves.has(k))

      expect(missingInAr, `Missing AR keys in "${ns}": ${missingInAr.join(', ')}`).toEqual([])
      expect(extraInAr, `Extra AR keys in "${ns}": ${extraInAr.join(', ')}`).toEqual([])

      for (const [key, enVal] of enLeaves.entries()) {
        const arVal = arLeaves.get(key) ?? ''
        expect(enVal.trim().length, `Empty EN value at ${ns}:${key}`).toBeGreaterThan(0)
        expect(arVal.trim().length, `Empty AR value at ${ns}:${key}`).toBeGreaterThan(0)

        const enVars = extractPlaceholders(enVal)
        const arVars = extractPlaceholders(arVal)
        expect(
          arVars,
          `Interpolation mismatch at ${ns}:${key} (EN=${enVars.join(',')}, AR=${arVars.join(',')})`,
        ).toEqual(enVars)
      }
    })
  }
})

describe('i18n formatting & helpers', () => {
  it('uses ar-u-ca-gregory-nu-arab for Arabic and en-US for English', () => {
    expect(getIntlLocale('AR')).toBe('ar-u-ca-gregory-nu-arab')
    expect(getIntlLocale('ar')).toBe('ar-u-ca-gregory-nu-arab')
    expect(getIntlLocale('EN')).toBe('en-US')
  })

  it('formats integers with Eastern Arabic-Indic digits in AR and Western digits in EN', () => {
    const ar = formatInteger(12345, 'AR')
    const en = formatInteger(12345, 'EN')
    expect(ar).toMatch(/[٠-٩]/)
    expect(en).toBe('12,345')
  })

  it('formats dates using Gregorian calendar with Arabic digits/months in AR', () => {
    const date = '2026-12-26T10:00:00.000Z'
    const ar = formatDate(date, 'AR')
    const en = formatDate(date, 'EN')
    expect(ar).toMatch(/[٠-٩]/)
    expect(ar).toContain('ديسمبر')
    expect(en).toContain('2026')
  })

  it('formats currency and percentages for both locales', () => {
    expect(formatCurrency(1500, 'SAR', 'AR')).toMatch(/[٠-٩]/)
    expect(formatCurrency(1500, 'USD', 'EN')).toContain('1,500')
    expect(formatPercent(25, 'AR')).toMatch(/[٠-٩]/)
    expect(formatPercent(25, 'EN')).toContain('25%')
  })

  it('picks localized bilingual DB values with fallback', () => {
    expect(pickLocalized('Company', 'شركة', 'AR')).toBe('شركة')
    expect(pickLocalized('Company', 'شركة', 'EN')).toBe('Company')
    expect(pickLocalized('Company', '', 'AR')).toBe('Company')
    expect(pickLocalized('', 'شركة', 'EN')).toBe('شركة')

    const rec = { legalNameEn: 'Acme', legalNameAr: 'أكمي' }
    expect(pickLocalizedField(rec, 'legalName', 'AR')).toBe('أكمي')
    expect(pickLocalizedField(rec, 'legalName', 'EN')).toBe('Acme')
  })

  it('translates known server errors with raw fallback', () => {
    const tEn = i18n.getFixedT('en', ['common', 'errors'])
    const tAr = i18n.getFixedT('ar', ['common', 'errors'])
    expect(translateError(new Error('UNAUTHORIZED: missing'), tEn)).toContain('signed in')
    expect(translateError(new Error('UNAUTHORIZED: missing'), tAr)).toContain('تسجيل الدخول')
    expect(translateError(new Error('Custom backend issue'), tEn)).toBe('Custom backend issue')
  })
})

describe('Arabic RTL component rendering', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('ar')
    useAdminUiStore.getState().setLocale('AR')
  })

  afterEach(async () => {
    await i18n.changeLanguage('en')
    useAdminUiStore.getState().setLocale('EN')
  })

  it('renders StatusBadge in Arabic', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <StatusBadge status="ACTIVE" />
      </I18nextProvider>,
    )
    expect(screen.getByText('نشط')).toBeInTheDocument()
  })

  it('renders LocaleToggle showing EN switch label while in AR mode', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <LocaleToggle />
      </I18nextProvider>,
    )
    expect(screen.getByRole('button', { name: 'اللغة' })).toHaveTextContent('EN')
  })

  it('renders ContactForm in Arabic', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <ContactForm />
      </I18nextProvider>,
    )
    expect(screen.getByLabelText('الاسم')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'إرسال الرسالة' })).toBeInTheDocument()
  })
})
