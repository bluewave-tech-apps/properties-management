import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { PrismaClient } from '../src/generated/prisma/client'
import type { EntityTargetType } from '../src/generated/prisma/client'
import {
  OWNERS_MODULE_DEF,
  OWNERS_PERMISSIONS_CATALOG,
} from '../src/modules/owners/domain/rbac-catalog'
import { COMPANY_ROLE_TEMPLATE_DEFS } from '../src/modules/rbac/domain/role-templates'

const OWNER_ENTITY_TYPES = [
  { code: 'individual', nameEn: 'Individual', nameAr: 'فرد', sortOrder: 1 },
  { code: 'company', nameEn: 'Private Company (LLC)', nameAr: 'شركة خاصة (ذ.م.م)', sortOrder: 2 },
  { code: 'joint_stock', nameEn: 'Joint Stock Company', nameAr: 'شركة مساهمة', sortOrder: 3 },
  { code: 'organization', nameEn: 'Non-Profit / Organization', nameAr: 'منظمة / مؤسسة', sortOrder: 4 },
  { code: 'trust_waqf', nameEn: 'Trust / Waqf', nameAr: 'وقف / صندوق ائتماني', sortOrder: 5 },
  { code: 'government', nameEn: 'Government Entity', nameAr: 'جهة حكومية', sortOrder: 6 },
  { code: 'estate_heirs', nameEn: 'Estate / Heirs', nameAr: 'تركة / ورثة', sortOrder: 7 },
] as const

const OWNER_DOCUMENT_TYPES: readonly {
  code: string
  nameEn: string
  nameAr: string
  categoryEn: string
  categoryAr: string
  requiresExpiryDate: boolean
  requiresVerification: boolean
  requiresApproval: boolean
  isMandatory: boolean
  applicableTargets: EntityTargetType[]
}[] = [
  { code: 'owner_national_id', nameEn: 'National ID Copy', nameAr: 'صورة الهوية الوطنية', categoryEn: 'Identity Documents', categoryAr: 'مستندات الهوية', requiresExpiryDate: true, requiresVerification: true, requiresApproval: false, isMandatory: true, applicableTargets: ['OWNER'] },
  { code: 'owner_passport', nameEn: 'Passport Copy', nameAr: 'صورة جواز السفر', categoryEn: 'Identity Documents', categoryAr: 'مستندات الهوية', requiresExpiryDate: true, requiresVerification: true, requiresApproval: false, isMandatory: false, applicableTargets: ['OWNER'] },
  { code: 'owner_ownership_proof', nameEn: 'Ownership Proof Certificate', nameAr: 'شهادة إثبات ملكية', categoryEn: 'Ownership Proof', categoryAr: 'إثبات الملكية', requiresExpiryDate: false, requiresVerification: true, requiresApproval: true, isMandatory: true, applicableTargets: ['OWNER', 'PROPERTY', 'UNIT'] },
  { code: 'owner_sale_contract', nameEn: 'Sale / Purchase Contract', nameAr: 'عقد بيع / شراء', categoryEn: 'Contracts', categoryAr: 'العقود', requiresExpiryDate: false, requiresVerification: true, requiresApproval: true, isMandatory: false, applicableTargets: ['OWNER', 'TRANSFER', 'PROPERTY'] },
  { code: 'owner_inheritance_doc', nameEn: 'Inheritance Deed / Succession Order', nameAr: 'حصر إرث / إعلام شرعي', categoryEn: 'Legal Documents', categoryAr: 'مستندات قانونية', requiresExpiryDate: false, requiresVerification: true, requiresApproval: true, isMandatory: false, applicableTargets: ['OWNER', 'TRANSFER', 'JOINT_GROUP'] },
  { code: 'owner_power_of_attorney', nameEn: 'Power of Attorney (POA)', nameAr: 'توكيل رسمي / وكالة شرعية', categoryEn: 'Legal Documents', categoryAr: 'مستندات قانونية', requiresExpiryDate: true, requiresVerification: true, requiresApproval: true, isMandatory: false, applicableTargets: ['OWNER', 'JOINT_GROUP', 'TRANSFER'] },
  { code: 'owner_company_docs', nameEn: 'Commercial Registration & Articles', nameAr: 'السجل التجاري وعقد التأسيس', categoryEn: 'Company Legal Documents', categoryAr: 'مستندات قانونية للشركات', requiresExpiryDate: true, requiresVerification: true, requiresApproval: false, isMandatory: false, applicableTargets: ['OWNER'] },
  { code: 'owner_tax_doc', nameEn: 'Tax Registration Certificate', nameAr: 'شهادة التسجيل الضريبي', categoryEn: 'Tax Documents', categoryAr: 'مستندات ضريبية', requiresExpiryDate: true, requiresVerification: true, requiresApproval: false, isMandatory: false, applicableTargets: ['OWNER'] },
  { code: 'owner_bank_proof', nameEn: 'Bank Account Proof / IBAN Letter', nameAr: 'خطاب إثبات الحساب البنكي / الآيبان', categoryEn: 'Bank Account Proof', categoryAr: 'إثبات الحساب البنكي', requiresExpiryDate: false, requiresVerification: true, requiresApproval: false, isMandatory: false, applicableTargets: ['OWNER'] },
  { code: 'owner_financial_agreement', nameEn: 'Owner Financial Agreement', nameAr: 'اتفاقية مالية للمالك', categoryEn: 'Agreements', categoryAr: 'الاتفاقيات', requiresExpiryDate: true, requiresVerification: true, requiresApproval: true, isMandatory: false, applicableTargets: ['OWNER', 'AGREEMENT'] },
  { code: 'owner_transfer_deed', nameEn: 'Ownership Transfer Deed', nameAr: 'صك نقل الملكية', categoryEn: 'Transfer Documents', categoryAr: 'مستندات نقل الملكية', requiresExpiryDate: false, requiresVerification: true, requiresApproval: true, isMandatory: true, applicableTargets: ['TRANSFER', 'PROPERTY', 'UNIT'] },
  { code: 'owner_court_order', nameEn: 'Court Order / Legal Ruling', nameAr: 'حكم قضائي / أمر محكمة', categoryEn: 'Legal Documents', categoryAr: 'مستندات قانونية', requiresExpiryDate: false, requiresVerification: true, requiresApproval: true, isMandatory: false, applicableTargets: ['OWNER', 'TRANSFER', 'JOINT_GROUP'] },
]

export async function seedOwnersModule(prisma: PrismaClient) {
  // 1. Permission module `owners`
  const mod = await prisma.permissionModule.upsert({
    where: { code: OWNERS_MODULE_DEF.code },
    update: { nameEn: OWNERS_MODULE_DEF.nameEn, nameAr: OWNERS_MODULE_DEF.nameAr, sortOrder: OWNERS_MODULE_DEF.sortOrder },
    create: {
      code: OWNERS_MODULE_DEF.code,
      nameEn: OWNERS_MODULE_DEF.nameEn,
      nameAr: OWNERS_MODULE_DEF.nameAr,
      sortOrder: OWNERS_MODULE_DEF.sortOrder,
      isSystem: true,
    },
  })

  // 2. Permissions catalog (idempotent)
  const permIdByCode = new Map<string, string>()
  for (const p of OWNERS_PERMISSIONS_CATALOG) {
    const row = await prisma.permission.upsert({
      where: { code: p.code },
      update: {},
      create: {
        moduleId: mod.id,
        resource: p.resource,
        action: p.action,
        code: p.code,
        nameEn: p.nameEn,
        nameAr: p.nameAr,
        accessKind: p.accessKind,
        isSystem: true,
        isActive: true,
      },
    })
    permIdByCode.set(p.code, row.id)
  }

  // 3. Grant all `owners.*` permissions to platform_super_admin
  const superAdmin = await prisma.role.findFirst({
    where: { scopeType: 'PLATFORM', companyId: null, code: 'platform_super_admin' },
    select: { id: true },
  })
  if (superAdmin) {
    await prisma.rolePermission.createMany({
      data: [...permIdByCode.values()].map((permissionId) => ({ roleId: superAdmin.id, permissionId })),
      skipDuplicates: true,
    })
  }

  // 4. Sync new role templates for every existing company (never deletes customized perms)
  const companies = await prisma.company.findMany({
    select: { id: true, currencyId: true, countryId: true },
    orderBy: { createdAt: 'asc' },
  })
  const allPerms = await prisma.permission.findMany({ select: { id: true, code: true } })
  const allPermIdByCode = new Map(allPerms.map((p) => [p.code, p.id]))

  let rolesSeeded = 0
  for (const company of companies) {
    for (const tpl of COMPANY_ROLE_TEMPLATE_DEFS) {
      const existingRole = await prisma.role.findFirst({
        where: { scopeType: 'COMPANY', companyId: company.id, code: tpl.code },
        select: { id: true },
      })
      let roleId: string
      if (!existingRole) {
        const created = await prisma.role.create({
          data: {
            scopeType: 'COMPANY',
            companyId: company.id,
            code: tpl.code,
            nameEn: tpl.nameEn,
            nameAr: tpl.nameAr,
            description: tpl.description,
            isSystemTemplate: true,
            hierarchyRank: tpl.hierarchyRank,
          },
        })
        roleId = created.id
        rolesSeeded += 1
        const rpData = tpl.permissions
          .map((code) => allPermIdByCode.get(code))
          .filter((id): id is string => Boolean(id))
          .map((permissionId) => ({ roleId, permissionId }))
        await prisma.rolePermission.createMany({ data: rpData, skipDuplicates: true })
      } else {
        roleId = existingRole.id
        // Safely attach only newly introduced `owners.*` permissions to matching standard templates
        const ownerPermIds = tpl.permissions
          .filter((c) => c.startsWith('owners.'))
          .map((c) => permIdByCode.get(c))
          .filter((id): id is string => Boolean(id))
        if (ownerPermIds.length > 0) {
          await prisma.rolePermission.createMany({
            data: ownerPermIds.map((permissionId) => ({ roleId, permissionId })),
            skipDuplicates: true,
          })
        }
      }
    }
  }

  // 5. Global configurable Owner Entity Types
  for (const et of OWNER_ENTITY_TYPES) {
    const existing = await prisma.ownerEntityTypeConfig.findFirst({
      where: { companyId: null, code: et.code },
      select: { id: true },
    })
    if (!existing) {
      await prisma.ownerEntityTypeConfig.create({
        data: {
          companyId: null,
          code: et.code,
          nameEn: et.nameEn,
          nameAr: et.nameAr,
          sortOrder: et.sortOrder,
          isSystem: true,
          isActive: true,
        },
      })
    }
  }

  // 6. Global Owner Document Types (extend `property_document_types`)
  for (const dt of OWNER_DOCUMENT_TYPES) {
    const existing = await prisma.propertyDocumentType.findFirst({
      where: { companyId: null, code: dt.code },
      select: { id: true },
    })
    if (!existing) {
      await prisma.propertyDocumentType.create({
        data: {
          companyId: null,
          code: dt.code,
          nameEn: dt.nameEn,
          nameAr: dt.nameAr,
          categoryEn: dt.categoryEn,
          categoryAr: dt.categoryAr,
          requiresExpiryDate: dt.requiresExpiryDate,
          requiresVerification: dt.requiresVerification,
          requiresApproval: dt.requiresApproval,
          isMandatory: dt.isMandatory,
          applicableTargets: dt.applicableTargets,
          isActive: true,
        },
      })
    }
  }

  // 7. Sample Demo Data for first company (idempotent)
  let demoSeeded = false
  const demoCompany = companies[0]
  if (demoCompany) {
    const companyId = demoCompany.id
    const branch = await prisma.branch.findFirst({ where: { companyId }, orderBy: { isHeadOffice: 'desc' } })
    const prop = await prisma.property.findFirst({ where: { companyId }, orderBy: { createdAt: 'asc' } })

    const own1 = await upsertDemoOwner(prisma, companyId, 'OWN-DEMO-001', {
      ownerType: 'INDIVIDUAL',
      classification: 'HIGH_NET_WORTH',
      status: 'ACTIVE',
      nameEn: 'Tariq Al-Mansoor',
      nameAr: 'طارق المنصور',
      email: 'tariq.mansoor@example.com',
      phone: '+966501112233',
      nationalOrRegMasked: '******4821',
      nationalityCountryId: demoCompany.countryId,
    })
    const own2 = await upsertDemoOwner(prisma, companyId, 'OWN-DEMO-002', {
      ownerType: 'COMPANY',
      classification: 'CORPORATE',
      status: 'ACTIVE',
      nameEn: 'Horizon Real Estate Holdings LLC',
      nameAr: 'شركة أفق القابضة للعقارات ذ.م.م',
      email: 'legal@horizon-re.example.com',
      phone: '+966112223344',
      nationalOrRegMasked: '******9012',
      taxRegistrationNoMasked: '******7788',
      commercialRegistrationNoMasked: '******5544',
      nationalityCountryId: demoCompany.countryId,
    })
    await upsertDemoOwner(prisma, companyId, 'OWN-DEMO-003', {
      ownerType: 'ORGANIZATION',
      classification: 'INSTITUTIONAL',
      status: 'PENDING_VERIFICATION',
      nameEn: 'Al-Noor Endowment Foundation',
      nameAr: 'مؤسسة النور الوقفية',
      email: 'endowment@alnoor.example.org',
      phone: '+966113334455',
      nationalityCountryId: demoCompany.countryId,
    })

    // Contacts & bank account for demo owner 1
    const hasContact = await prisma.ownerContact.count({ where: { companyId, ownerId: own1.id } })
    if (hasContact === 0) {
      await prisma.ownerContact.createMany({
        data: [
          { companyId, ownerId: own1.id, contactType: 'MOBILE', label: 'Primary Mobile', value: '+966501112233', isPrimary: true, isVerified: true },
          { companyId, ownerId: own1.id, contactType: 'EMAIL', label: 'Primary Email', value: 'tariq.mansoor@example.com', isPrimary: true, isVerified: true },
        ],
      })
    }

    const hasBank = await prisma.ownerBankAccount.count({ where: { companyId, ownerId: own1.id } })
    let bankId: string | null = null
    if (hasBank === 0) {
      const bank = await prisma.ownerBankAccount.create({
        data: {
          companyId,
          ownerId: own1.id,
          bankName: 'Al Rajhi Bank',
          branchName: 'Olaya Main Branch',
          accountHolderName: 'Tariq Al-Mansoor',
          ibanMasked: 'SA03************1234',
          accountNoMasked: '******8901',
          swiftCode: 'RJHISARI',
          currencyId: demoCompany.currencyId,
          isPrimary: true,
          verificationStatus: 'VERIFIED',
          verifiedAt: new Date(),
        },
      })
      bankId = bank.id
    }

    if (prop) {
      // Joint ownership group + 60/40 shares (only if property has no ownerships yet)
      const existingShares = await prisma.propertyOwnership.count({ where: { companyId, propertyId: prop.id } })
      if (existingShares === 0) {
        const grp = await prisma.ownershipGroup.upsert({
          where: { companyId_code: { companyId, code: 'GRP-DEMO-001' } },
          update: {},
          create: {
            companyId,
            code: 'GRP-DEMO-001',
            nameEn: `${prop.nameEn} Joint Owners`,
            nameAr: `ملاك ${prop.nameAr} المشتركين`,
            scopeLevel: 'PROPERTY',
            propertyId: prop.id,
            primaryOwnerId: own1.id,
            approvalPolicy: 'OWNERSHIP_WEIGHTED_MAJORITY',
            quorumPercent: 60.0,
            silenceCountsAsApproval: false,
          },
        })
        await prisma.ownershipGroupMember.createMany({
          data: [
            { companyId, groupId: grp.id, ownerId: own1.id, ownershipPercentage: 60.0, isPrimaryContact: true, effectiveFrom: new Date('2025-01-01') },
            { companyId, groupId: grp.id, ownerId: own2.id, ownershipPercentage: 40.0, isPrimaryContact: false, effectiveFrom: new Date('2025-01-01') },
          ],
          skipDuplicates: true,
        })
        await prisma.propertyOwnership.createMany({
          data: [
            { companyId, scopeLevel: 'PROPERTY', propertyId: prop.id, ownerId: own1.id, ownershipType: 'JOINT', rightType: 'LEGAL_OWNERSHIP', ownershipGroupId: grp.id, ownershipPercentage: 60.0, isPrimaryContact: true, verificationStatus: 'APPROVED', effectiveFrom: new Date('2025-01-01'), approvedAt: new Date() },
            { companyId, scopeLevel: 'PROPERTY', propertyId: prop.id, ownerId: own2.id, ownershipType: 'JOINT', rightType: 'LEGAL_OWNERSHIP', ownershipGroupId: grp.id, ownershipPercentage: 40.0, isPrimaryContact: false, verificationStatus: 'APPROVED', effectiveFrom: new Date('2025-01-01'), approvedAt: new Date() },
          ],
        })
      }

      // Sample versioned Owner Agreement with custom financial distribution (50/50 != 60/40 legal)
      if (branch) {
        const agr = await prisma.managementAgreement.upsert({
          where: { companyId_agreementNumber: { companyId, agreementNumber: 'MGA-DEMO-001' } },
          update: {},
          create: {
            companyId,
            branchId: branch.id,
            agreementNumber: 'MGA-DEMO-001',
            titleEn: 'Joint Revenue Distribution & Management Agreement',
            titleAr: 'اتفاقية إدارة وتوزيع العوائد المشتركة',
            agreementType: 'OWNER_FINANCIAL',
            status: 'ACTIVE',
            approvalStatus: 'APPROVED',
            startDate: new Date('2025-01-01'),
            endDate: new Date('2027-12-31'),
            currentVersionNo: 1,
            paymentSchedule: 'MONTHLY',
            maintenanceApprovalLimit: 15000.0,
            ownerApprovalRequired: true,
            approvedAt: new Date(),
          },
        })
        const ver = await prisma.agreementVersion.upsert({
          where: { agreementId_versionNo: { agreementId: agr.id, versionNo: 1 } },
          update: {},
          create: {
            companyId,
            agreementId: agr.id,
            versionNo: 1,
            status: 'APPROVED',
            effectiveFrom: new Date('2025-01-01'),
            effectiveTo: new Date('2027-12-31'),
            termsJson: { commissionPct: 5.0, note: 'Custom 50/50 cashflow split distinct from 60/40 legal title' },
            changeSummary: 'Initial approved demo version',
            approvedAt: new Date(),
          },
        })
        const distCount = await prisma.agreementDistributionRule.count({ where: { companyId, agreementVersionId: ver.id } })
        if (distCount === 0) {
          await prisma.agreementDistributionRule.createMany({
            data: [
              { companyId, agreementVersionId: ver.id, ownerId: own1.id, category: 'RENTAL_INCOME', method: 'FIXED_PERCENTAGE', fixedPercentage: 50.0, priorityOrder: 1, currencyId: demoCompany.currencyId },
              { companyId, agreementVersionId: ver.id, ownerId: own2.id, category: 'RENTAL_INCOME', method: 'FIXED_PERCENTAGE', fixedPercentage: 50.0, priorityOrder: 2, currencyId: demoCompany.currencyId },
            ],
          })
        }
      }

      // Sample immutable ledger entries (accrued + collected + management fee)
      const ledgerExists = await prisma.ownerLedgerEntry.count({ where: { companyId, idempotencyKey: 'seed-ledger-rent-2026-12' } })
      if (ledgerExists === 0) {
        const rentEntry = await prisma.ownerLedgerEntry.create({
          data: {
            companyId,
            entryNo: 'LDG-DEMO-0001',
            ownerId: own1.id,
            propertyId: prop.id,
            entryType: 'RENTAL_INCOME',
            basis: 'COLLECTED',
            debitAmount: 0,
            creditAmount: 25000,
            currencyId: demoCompany.currencyId,
            entryDate: new Date('2026-12-01'),
            effectivePeriod: '2026-12',
            sourceType: 'SEED_COLLECTION',
            idempotencyKey: 'seed-ledger-rent-2026-12',
            description: 'Collected rental income (December 2026 demo)',
          },
        })
        const feeEntry = await prisma.ownerLedgerEntry.create({
          data: {
            companyId,
            entryNo: 'LDG-DEMO-0002',
            ownerId: own1.id,
            propertyId: prop.id,
            entryType: 'MANAGEMENT_FEE',
            basis: 'COLLECTED',
            debitAmount: 1250,
            creditAmount: 0,
            currencyId: demoCompany.currencyId,
            entryDate: new Date('2026-12-02'),
            effectivePeriod: '2026-12',
            sourceType: 'SEED_FEE',
            idempotencyKey: 'seed-ledger-fee-2026-12',
            description: '5% management fee deduction (December 2026 demo)',
          },
        })
        await prisma.ownerLedgerEntry.create({
          data: {
            companyId,
            entryNo: 'LDG-DEMO-0003',
            ownerId: own1.id,
            propertyId: prop.id,
            entryType: 'RENTAL_INCOME',
            basis: 'ACCRUED',
            debitAmount: 0,
            creditAmount: 10000,
            currencyId: demoCompany.currencyId,
            entryDate: new Date('2026-12-15'),
            effectivePeriod: '2026-12',
            sourceType: 'SEED_ACCRUAL',
            idempotencyKey: 'seed-ledger-accrued-2026-12',
            description: 'Accrued rental receivable (pending collection)',
          },
        })

        // Finalized demo statement
        const stmt = await prisma.ownerStatement.upsert({
          where: { companyId_statementNumber: { companyId, statementNumber: 'STM-DEMO-0001' } },
          update: {},
          create: {
            companyId,
            statementNumber: 'STM-DEMO-0001',
            ownerId: own1.id,
            propertyId: prop.id,
            currencyId: demoCompany.currencyId,
            periodStart: new Date('2026-12-01'),
            periodEnd: new Date('2026-12-31'),
            status: 'FINALIZED',
            openingBalance: 0,
            accruedTotal: 10000,
            collectedTotal: 25000,
            feesTotal: 1250,
            expensesTotal: 0,
            retentionsTotal: 0,
            adjustmentsTotal: 0,
            payoutsTotal: 0,
            closingBalance: 33750,
            approvedAt: new Date(),
            finalizedAt: new Date(),
          },
        })
        await prisma.ownerStatementLine.createMany({
          data: [
            { companyId, statementId: stmt.id, ledgerEntryId: rentEntry.id, category: 'RENTAL_INCOME', basis: 'COLLECTED', debitAmount: 0, creditAmount: 25000, lineDate: new Date('2026-12-01'), description: rentEntry.description },
            { companyId, statementId: stmt.id, ledgerEntryId: feeEntry.id, category: 'MANAGEMENT_FEE', basis: 'COLLECTED', debitAmount: 1250, creditAmount: 0, lineDate: new Date('2026-12-02'), description: feeEntry.description },
          ],
          skipDuplicates: true,
        })

        // Draft demo payout request
        await prisma.ownerPayout.upsert({
          where: { companyId_idempotencyKey: { companyId, idempotencyKey: 'seed-payout-demo-0001' } },
          update: {},
          create: {
            companyId,
            payoutNumber: 'PAY-DEMO-0001',
            ownerId: own1.id,
            bankAccountId: bankId,
            currencyId: demoCompany.currencyId,
            policy: 'ON_DEMAND',
            paymentMethod: 'BANK_TRANSFER',
            status: 'PENDING_APPROVAL',
            requestedAmount: 15000,
            deductionsAmount: 0,
            retentionsAmount: 0,
            netPayableAmount: 15000,
            paidAmount: 0,
            idempotencyKey: 'seed-payout-demo-0001',
            notes: 'Demo payout awaiting Finance Manager approval',
          },
        })
      }
      demoSeeded = true
    }
  }

  return {
    module: OWNERS_MODULE_DEF.code,
    permissionsCount: OWNERS_PERMISSIONS_CATALOG.length,
    rolesSeeded,
    entityTypesCount: await prisma.ownerEntityTypeConfig.count(),
    demoSeeded,
  }
}

async function upsertDemoOwner(
  prisma: PrismaClient,
  companyId: string,
  code: string,
  data: {
    ownerType: 'INDIVIDUAL' | 'COMPANY' | 'ORGANIZATION' | 'LEGAL_ENTITY'
    classification: 'RETAIL' | 'HIGH_NET_WORTH' | 'CORPORATE' | 'INSTITUTIONAL'
    status: 'DRAFT' | 'PENDING_VERIFICATION' | 'ACTIVE'
    nameEn: string
    nameAr: string
    email?: string
    phone?: string
    nationalOrRegMasked?: string
    taxRegistrationNoMasked?: string
    commercialRegistrationNoMasked?: string
    nationalityCountryId?: string
  },
) {
  return prisma.owner.upsert({
    where: { companyId_code: { companyId, code } },
    update: {},
    create: {
      companyId,
      code,
      ...data,
      verifiedAt: data.status === 'ACTIVE' ? new Date() : null,
    },
  })
}

const isDirect = import.meta.url.endsWith(process.argv[1]?.replace(/\\/g, '/') ?? '')
if (isDirect) {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is required for seeding')
  const pool = new Pool({ connectionString })
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })
  seedOwnersModule(prisma)
    .then((summary) => console.log('Owners seed complete:', summary))
    .catch((err) => {
      console.error('Seed failed:', err)
      process.exitCode = 1
    })
    .finally(async () => {
      await prisma.$disconnect()
      await pool.end()
    })
}
