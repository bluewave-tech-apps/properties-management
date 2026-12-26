export type OwnersAccessKind = 'READ' | 'WRITE' | 'DELETE' | 'ADMIN' | 'EXPORT'

export interface OwnersPermissionDef {
  readonly moduleCode: 'owners'
  readonly resource: string
  readonly action: string
  readonly code: string
  readonly nameEn: string
  readonly nameAr: string
  readonly accessKind: OwnersAccessKind
}

export const OWNERS_MODULE_DEF = {
  code: 'owners',
  nameEn: 'Owners & Ownership Management',
  nameAr: 'إدارة الملاك والملكية',
  sortOrder: 11,
} as const

export const OWNERS_PERMISSIONS_CATALOG: readonly OwnersPermissionDef[] = [
  // Dashboard & Reports
  { moduleCode: 'owners', resource: 'dashboard', action: 'view', code: 'owners.dashboard.view', nameEn: 'View Owners Dashboard', nameAr: 'عرض لوحة الملاك والملكية', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'report', action: 'view', code: 'owners.report.view', nameEn: 'View Owners Reports', nameAr: 'عرض تقارير الملاك', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'report', action: 'export', code: 'owners.report.export', nameEn: 'Export Owners Reports', nameAr: 'تصدير تقارير الملاك', accessKind: 'EXPORT' },

  // Owners
  { moduleCode: 'owners', resource: 'owner', action: 'view', code: 'owners.owner.view', nameEn: 'View Owners', nameAr: 'عرض الملاك', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'owner', action: 'create', code: 'owners.owner.create', nameEn: 'Create Owner', nameAr: 'تسجيل مالك', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'owner', action: 'update', code: 'owners.owner.update', nameEn: 'Update Owner', nameAr: 'تعديل مالك', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'owner', action: 'archive', code: 'owners.owner.archive', nameEn: 'Archive Owner', nameAr: 'أرشفة مالك', accessKind: 'DELETE' },
  { moduleCode: 'owners', resource: 'owner', action: 'verify', code: 'owners.owner.verify', nameEn: 'Verify Owner', nameAr: 'التحقق من مالك', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'owner', action: 'suspend', code: 'owners.owner.suspend', nameEn: 'Suspend Owner', nameAr: 'إيقاف مالك', accessKind: 'DELETE' },
  { moduleCode: 'owners', resource: 'owner', action: 'merge', code: 'owners.owner.merge', nameEn: 'Merge Duplicate Owners', nameAr: 'دمج الملاك المكررين', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'owner', action: 'pii_view', code: 'owners.owner.pii_view', nameEn: 'Reveal Encrypted Owner PII/IBAN', nameAr: 'عرض البيانات السرية للمالك', accessKind: 'ADMIN' },

  // Bank Accounts & Representatives
  { moduleCode: 'owners', resource: 'bank_account', action: 'view', code: 'owners.bank_account.view', nameEn: 'View Owner Bank Accounts', nameAr: 'عرض الحسابات البنكية للملاك', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'bank_account', action: 'manage', code: 'owners.bank_account.manage', nameEn: 'Manage Owner Bank Accounts', nameAr: 'إدارة الحسابات البنكية للملاك', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'bank_account', action: 'verify', code: 'owners.bank_account.verify', nameEn: 'Verify Owner Bank Accounts', nameAr: 'التحقق من الحسابات البنكية', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'representative', action: 'view', code: 'owners.representative.view', nameEn: 'View Owner Representatives', nameAr: 'عرض ممثلي الملاك', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'representative', action: 'manage', code: 'owners.representative.manage', nameEn: 'Manage Owner Representatives', nameAr: 'إدارة ممثلي الملاك والوكالات', accessKind: 'WRITE' },

  // Ownership Shares
  { moduleCode: 'owners', resource: 'share', action: 'view', code: 'owners.share.view', nameEn: 'View Ownership Shares', nameAr: 'عرض حصص الملكية', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'share', action: 'create', code: 'owners.share.create', nameEn: 'Create Ownership Share', nameAr: 'إضافة حصة ملكية', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'share', action: 'update', code: 'owners.share.update', nameEn: 'Update Draft Ownership Share', nameAr: 'تعديل مسودة حصة ملكية', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'share', action: 'verify', code: 'owners.share.verify', nameEn: 'Verify Ownership Share', nameAr: 'التحقق من حصة ملكية', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'share', action: 'approve', code: 'owners.share.approve', nameEn: 'Approve Ownership Share', nameAr: 'اعتماد حصة ملكية', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'share', action: 'history_view', code: 'owners.share.history_view', nameEn: 'View Ownership History', nameAr: 'عرض تاريخ الملكية', accessKind: 'READ' },

  // Joint Ownership
  { moduleCode: 'owners', resource: 'joint_group', action: 'view', code: 'owners.joint_group.view', nameEn: 'View Joint Ownership Groups', nameAr: 'عرض مجموعات الملكية المشتركة', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'joint_group', action: 'create', code: 'owners.joint_group.create', nameEn: 'Create Joint Ownership Group', nameAr: 'إنشاء مجموعة ملكية مشتركة', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'joint_group', action: 'update', code: 'owners.joint_group.update', nameEn: 'Update Joint Ownership Group', nameAr: 'تعديل مجموعة ملكية مشتركة', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'joint_group', action: 'approve', code: 'owners.joint_group.approve', nameEn: 'Record Joint Ownership Approvals', nameAr: 'تسجيل موافقات الملكية المشتركة', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'joint_group', action: 'representatives_manage', code: 'owners.joint_group.representatives_manage', nameEn: 'Manage Joint Group Representatives', nameAr: 'إدارة ممثلي الملكية المشتركة', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'joint_group', action: 'disputes_manage', code: 'owners.joint_group.disputes_manage', nameEn: 'Manage Ownership Disputes', nameAr: 'إدارة نزاعات الملكية', accessKind: 'ADMIN' },

  // Ownership Transfers
  { moduleCode: 'owners', resource: 'transfer', action: 'view', code: 'owners.transfer.view', nameEn: 'View Ownership Transfers', nameAr: 'عرض نقل الملكية', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'transfer', action: 'create', code: 'owners.transfer.create', nameEn: 'Create Transfer Request', nameAr: 'إنشاء طلب نقل ملكية', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'transfer', action: 'review', code: 'owners.transfer.review', nameEn: 'Review Transfer Request', nameAr: 'مراجعة طلب نقل ملكية', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'transfer', action: 'approve', code: 'owners.transfer.approve', nameEn: 'Approve Transfer Request', nameAr: 'اعتماد نقل ملكية', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'transfer', action: 'execute', code: 'owners.transfer.execute', nameEn: 'Execute Ownership Transfer', nameAr: 'تنفيذ نقل الملكية', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'transfer', action: 'reverse', code: 'owners.transfer.reverse', nameEn: 'Reverse Ownership Transfer', nameAr: 'عكس نقل ملكية', accessKind: 'ADMIN' },

  // Owner Agreements
  { moduleCode: 'owners', resource: 'agreement', action: 'view', code: 'owners.agreement.view', nameEn: 'View Owner Agreements', nameAr: 'عرض اتفاقيات الملاك', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'agreement', action: 'create', code: 'owners.agreement.create', nameEn: 'Create Owner Agreement', nameAr: 'إنشاء اتفاقية مالك', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'agreement', action: 'update', code: 'owners.agreement.update', nameEn: 'Update Owner Agreement / Version', nameAr: 'تعديل اتفاقية مالك أو إصدار', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'agreement', action: 'approve', code: 'owners.agreement.approve', nameEn: 'Approve Owner Agreement', nameAr: 'اعتماد اتفاقية مالك', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'agreement', action: 'terminate', code: 'owners.agreement.terminate', nameEn: 'Terminate Owner Agreement', nameAr: 'إنهاء اتفاقية مالك', accessKind: 'DELETE' },
  { moduleCode: 'owners', resource: 'agreement', action: 'versions_view', code: 'owners.agreement.versions_view', nameEn: 'View Agreement Versions', nameAr: 'عرض إصدارات الاتفاقيات', accessKind: 'READ' },

  // Owner Financials
  { moduleCode: 'owners', resource: 'financial', action: 'view', code: 'owners.financial.view', nameEn: 'View Owner Financials & Ledger', nameAr: 'عرض المالية ودفتر أستاذ المالك', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'entitlement', action: 'view', code: 'owners.entitlement.view', nameEn: 'View Owner Entitlements', nameAr: 'عرض مستحقات الملاك', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'entitlement', action: 'calculate', code: 'owners.entitlement.calculate', nameEn: 'Calculate & Post Entitlements/Ledger', nameAr: 'احتساب وترحيل المستحقات والقيود', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'statement', action: 'view', code: 'owners.statement.view', nameEn: 'View Owner Statements', nameAr: 'عرض كشوف حساب الملاك', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'statement', action: 'generate', code: 'owners.statement.generate', nameEn: 'Generate Owner Statements', nameAr: 'إصدار كشوف حساب الملاك', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'statement', action: 'approve', code: 'owners.statement.approve', nameEn: 'Approve & Finalize Statements', nameAr: 'اعتماد وإقفال كشوف الحساب', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'statement', action: 'export', code: 'owners.statement.export', nameEn: 'Export Statements (PDF/Excel)', nameAr: 'تصدير كشوف الحساب', accessKind: 'EXPORT' },
  { moduleCode: 'owners', resource: 'payout', action: 'view', code: 'owners.payout.view', nameEn: 'View Owner Payouts', nameAr: 'عرض مدفوعات الملاك', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'payout', action: 'create', code: 'owners.payout.create', nameEn: 'Create Payout Request', nameAr: 'إنشاء طلب صرف للمالك', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'payout', action: 'approve', code: 'owners.payout.approve', nameEn: 'Approve Owner Payout', nameAr: 'اعتماد صرف للمالك', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'payout', action: 'execute', code: 'owners.payout.execute', nameEn: 'Execute Owner Payout', nameAr: 'تنفيذ صرف للمالك', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'payout', action: 'reverse', code: 'owners.payout.reverse', nameEn: 'Reverse Owner Payout', nameAr: 'عكس صرف للمالك', accessKind: 'ADMIN' },

  // Owner Documents
  { moduleCode: 'owners', resource: 'document', action: 'view', code: 'owners.document.view', nameEn: 'View Owner Documents', nameAr: 'عرض مستندات الملاك', accessKind: 'READ' },
  { moduleCode: 'owners', resource: 'document', action: 'upload', code: 'owners.document.upload', nameEn: 'Upload Owner Documents', nameAr: 'رفع مستندات الملاك', accessKind: 'WRITE' },
  { moduleCode: 'owners', resource: 'document', action: 'verify', code: 'owners.document.verify', nameEn: 'Verify Owner Documents', nameAr: 'التحقق من مستندات الملاك', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'document', action: 'approve', code: 'owners.document.approve', nameEn: 'Approve Owner Documents', nameAr: 'اعتماد مستندات الملاك', accessKind: 'ADMIN' },
  { moduleCode: 'owners', resource: 'document', action: 'download', code: 'owners.document.download', nameEn: 'Download Private Owner Documents', nameAr: 'تحميل مستندات الملاك الخاصة', accessKind: 'EXPORT' },
  { moduleCode: 'owners', resource: 'document', action: 'delete', code: 'owners.document.delete', nameEn: 'Delete Non-Retained Owner Documents', nameAr: 'حذف مستندات غير خاضعة للاحتفاظ', accessKind: 'DELETE' },
] as const

export const OWNERS_ALL_PERMISSION_CODES = OWNERS_PERMISSIONS_CATALOG.map((p) => p.code)
export const OWNERS_READ_PERMISSION_CODES = OWNERS_PERMISSIONS_CATALOG.filter((p) =>
  p.code.endsWith('.view') || p.code.endsWith('.history_view') || p.code.endsWith('.versions_view'),
).map((p) => p.code)
