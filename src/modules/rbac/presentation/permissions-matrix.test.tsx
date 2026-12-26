import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import i18n from '@/core/i18n/config'
import { PermissionsMatrix } from './permissions-matrix'

const sampleModules = [
  {
    id: 'm1',
    code: 'organization',
    nameEn: 'Organization Management',
    nameAr: 'إدارة الهيكل التنظيمي',
    permissions: [
      { id: 'p1', resource: 'company', action: 'view', code: 'organization.company.view', nameEn: 'View Companies', nameAr: 'عرض الشركات', accessKind: 'READ', isSystem: true },
      { id: 'p2', resource: 'company', action: 'create', code: 'organization.company.create', nameEn: 'Create Company', nameAr: 'إنشاء شركة', accessKind: 'WRITE', isSystem: true },
    ],
  },
]

describe('PermissionsMatrix UI', () => {
  it('shows unsaved indicator and submits updated permission IDs', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(
      <I18nextProvider i18n={i18n}>
        <PermissionsMatrix
          modules={sampleModules}
          initialSelectedIds={['p1']}
          canEdit={true}
          onSave={onSave}
        />
      </I18nextProvider>,
    )

    expect(screen.getByText('View Companies')).toBeInTheDocument()
    await user.click(screen.getByText('Create Company'))
    expect(screen.getByText(/unsaved changes/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /save changes/i }))
    expect(onSave).toHaveBeenCalledWith(['p1', 'p2'])
  })

  it('filters permissions by search query', async () => {
    const user = userEvent.setup()
    render(
      <I18nextProvider i18n={i18n}>
        <PermissionsMatrix modules={sampleModules} initialSelectedIds={[]} canEdit={true} onSave={vi.fn()} />
      </I18nextProvider>,
    )
    await user.type(screen.getByPlaceholderText(/filter permissions/i), 'create')
    expect(screen.getByText('Create Company')).toBeInTheDocument()
    expect(screen.queryByText('View Companies')).not.toBeInTheDocument()
  })
})
