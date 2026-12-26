import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { PrismaClient } from '../src/generated/prisma/client'
import type { EntityTargetType, FeatureDataType } from '../src/generated/prisma/client'

const PROPERTY_TYPES = [
  {
    code: 'residential',
    nameEn: 'Residential',
    nameAr: 'سكني',
    descriptionEn: 'Apartments, villas, townhouses, and multi-family residential properties.',
    descriptionAr: 'الشقق والفلل والتاون هاوس والعقارات السكنية متعددة الوحدات.',
    allowsBuildings: true,
    allowsDirectUnits: true,
    requiresFloors: false,
    requiresOwnerRegistration: false,
    requiresValuation: false,
    requiredFields: ['landAreaSqm'],
    sortOrder: 1,
  },
  {
    code: 'commercial',
    nameEn: 'Commercial',
    nameAr: 'تجاري',
    descriptionEn: 'Retail plazas, shops, showrooms, and commercial complexes.',
    descriptionAr: 'المجمعات التجارية والمحلات والمعارض.',
    allowsBuildings: true,
    allowsDirectUnits: true,
    requiresFloors: false,
    requiresOwnerRegistration: false,
    requiresValuation: true,
    requiredFields: ['landAreaSqm', 'builtUpAreaSqm'],
    sortOrder: 2,
  },
  {
    code: 'administrative',
    nameEn: 'Administrative / Office',
    nameAr: 'إداري / مكاتب',
    descriptionEn: 'Office towers and business centers requiring floor structures.',
    descriptionAr: 'الأبراج الإدارية ومراكز الأعمال التي تتطلب هيكلة طوابق.',
    allowsBuildings: true,
    allowsDirectUnits: false,
    requiresFloors: true,
    requiresOwnerRegistration: false,
    requiresValuation: true,
    requiredFields: ['builtUpAreaSqm'],
    sortOrder: 3,
  },
  {
    code: 'industrial',
    nameEn: 'Industrial',
    nameAr: 'صناعي',
    descriptionEn: 'Warehouses, logistics hubs, and factories.',
    descriptionAr: 'المستودعات والمراكز اللوجستية والمصانع.',
    allowsBuildings: true,
    allowsDirectUnits: true,
    requiresFloors: false,
    requiresOwnerRegistration: false,
    requiresValuation: false,
    requiredFields: ['landAreaSqm'],
    sortOrder: 4,
  },
  {
    code: 'land',
    nameEn: 'Land',
    nameAr: 'أرض',
    descriptionEn: 'Vacant or raw land plots without buildings.',
    descriptionAr: 'أراضٍ فضاء أو خام بدون مبانٍ.',
    allowsBuildings: false,
    allowsDirectUnits: true,
    requiresFloors: false,
    requiresOwnerRegistration: true,
    requiresValuation: true,
    requiredFields: ['landAreaSqm', 'deedNumber'],
    sortOrder: 5,
  },
  {
    code: 'compound',
    nameEn: 'Compound',
    nameAr: 'مجمع سكني مغلق',
    descriptionEn: 'Gated communities containing multiple buildings and shared amenities.',
    descriptionAr: 'مجمعات سكنية مغلقة تحتوي على عدة مبانٍ ومرافق مشتركة.',
    allowsBuildings: true,
    allowsDirectUnits: false,
    requiresFloors: false,
    requiresOwnerRegistration: false,
    requiresValuation: true,
    requiredFields: ['landAreaSqm'],
    sortOrder: 6,
  },
  {
    code: 'mixed_use',
    nameEn: 'Mixed Use',
    nameAr: 'متعدد الاستخدامات',
    descriptionEn: 'Developments combining residential, commercial, and office units.',
    descriptionAr: 'مشاريع تجمع بين الوحدات السكنية والتجارية والإدارية.',
    allowsBuildings: true,
    allowsDirectUnits: true,
    requiresFloors: false,
    requiresOwnerRegistration: false,
    requiresValuation: true,
    requiredFields: ['landAreaSqm', 'builtUpAreaSqm'],
    sortOrder: 7,
  },
  {
    code: 'hospitality',
    nameEn: 'Hospitality',
    nameAr: 'ضيافة وفندقي',
    descriptionEn: 'Hotels, serviced apartments, and resorts.',
    descriptionAr: 'الفنادق والشقق الفندقية والمنتجعات.',
    allowsBuildings: true,
    allowsDirectUnits: false,
    requiresFloors: true,
    requiresOwnerRegistration: false,
    requiresValuation: true,
    requiredFields: ['builtUpAreaSqm'],
    sortOrder: 8,
  },
] as const

const CLASSIFICATIONS = [
  { code: 'tier', nameEn: 'Market Tier', nameAr: 'الفئة السوقية', parentCode: null, sortOrder: 1 },
  { code: 'tier_luxury', nameEn: 'Luxury', nameAr: 'فاخر', parentCode: 'tier', sortOrder: 1 },
  { code: 'tier_premium', nameEn: 'Premium', nameAr: 'مميز', parentCode: 'tier', sortOrder: 2 },
  { code: 'tier_standard', nameEn: 'Standard', nameAr: 'قياسي', parentCode: 'tier', sortOrder: 3 },
  { code: 'tier_economy', nameEn: 'Economy', nameAr: 'اقتصادي', parentCode: 'tier', sortOrder: 4 },
  { code: 'grade', nameEn: 'Asset Grade', nameAr: 'تصنيف الأصل', parentCode: null, sortOrder: 2 },
  { code: 'grade_a', nameEn: 'Grade A', nameAr: 'درجة أ', parentCode: 'grade', sortOrder: 1 },
  { code: 'grade_b', nameEn: 'Grade B', nameAr: 'درجة ب', parentCode: 'grade', sortOrder: 2 },
  { code: 'grade_c', nameEn: 'Grade C', nameAr: 'درجة ج', parentCode: 'grade', sortOrder: 3 },
] as const

const FEATURE_DEFS: readonly {
  code: string
  categoryEn: string
  categoryAr: string
  nameEn: string
  nameAr: string
  dataType: FeatureDataType
  unitLabel: string | null
  applicableTargets: EntityTargetType[]
  isRequired?: boolean
  sortOrder: number
}[] = [
  { code: 'finishing_level', categoryEn: 'Specifications', categoryAr: 'المواصفات', nameEn: 'Finishing Level', nameAr: 'مستوى التشطيب', dataType: 'TEXT', unitLabel: null, applicableTargets: ['PROPERTY', 'BUILDING', 'UNIT'], sortOrder: 1 },
  { code: 'facade_direction', categoryEn: 'Specifications', categoryAr: 'المواصفات', nameEn: 'Facade Direction', nameAr: 'اتجاه الواجهة', dataType: 'TEXT', unitLabel: null, applicableTargets: ['PROPERTY', 'UNIT'], sortOrder: 2 },
  { code: 'view_type', categoryEn: 'Specifications', categoryAr: 'المواصفات', nameEn: 'View Type', nameAr: 'نوع الإطلالة', dataType: 'TEXT', unitLabel: null, applicableTargets: ['UNIT'], sortOrder: 3 },
  { code: 'furnished', categoryEn: 'Interior', categoryAr: 'التجهيزات الداخلية', nameEn: 'Furnished', nameAr: 'مفروش', dataType: 'BOOLEAN', unitLabel: null, applicableTargets: ['UNIT'], sortOrder: 4 },
  { code: 'smart_home', categoryEn: 'Technology', categoryAr: 'التقنية', nameEn: 'Smart Home Ready', nameAr: 'جاهز للمنزل الذكي', dataType: 'BOOLEAN', unitLabel: null, applicableTargets: ['PROPERTY', 'BUILDING', 'UNIT'], sortOrder: 5 },
  { code: 'ceiling_height', categoryEn: 'Dimensions', categoryAr: 'الأبعاد', nameEn: 'Ceiling Height', nameAr: 'ارتفاع السقف', dataType: 'NUMBER', unitLabel: 'm', applicableTargets: ['BUILDING', 'UNIT'], sortOrder: 6 },
  { code: 'electricity_meters', categoryEn: 'Utilities', categoryAr: 'المرافق', nameEn: 'Electricity Meters', nameAr: 'عدد عدادات الكهرباء', dataType: 'NUMBER', unitLabel: 'units', applicableTargets: ['PROPERTY', 'BUILDING', 'UNIT'], sortOrder: 7 },
  { code: 'handover_date', categoryEn: 'Timeline', categoryAr: 'الجدول الزمني', nameEn: 'Handover Date', nameAr: 'تاريخ التسليم', dataType: 'DATE', unitLabel: null, applicableTargets: ['PROPERTY', 'BUILDING', 'UNIT'], sortOrder: 8 },
]

const AMENITY_CATEGORIES = [
  { code: 'lifestyle', nameEn: 'Lifestyle & Leisure', nameAr: 'الترفيه ونمط الحياة', sortOrder: 1 },
  { code: 'security', nameEn: 'Security & Access', nameAr: 'الأمن والدخول', sortOrder: 2 },
  { code: 'parking_mobility', nameEn: 'Parking & Mobility', nameAr: 'المواقف والتنقل', sortOrder: 3 },
  { code: 'utilities_tech', nameEn: 'Utilities & Technology', nameAr: 'الخدمات والتقنية', sortOrder: 4 },
] as const

const AMENITIES = [
  { categoryCode: 'lifestyle', code: 'swimming_pool', nameEn: 'Swimming Pool', nameAr: 'مسبح', iconName: 'Waves' },
  { categoryCode: 'lifestyle', code: 'garden', nameEn: 'Garden', nameAr: 'حديقة', iconName: 'Trees' },
  { categoryCode: 'lifestyle', code: 'gym', nameEn: 'Gym / Fitness Center', nameAr: 'صالة رياضية', iconName: 'Dumbbell' },
  { categoryCode: 'lifestyle', code: 'kids_area', nameEn: 'Kids Play Area', nameAr: 'منطقة ألعاب أطفال', iconName: 'Baby' },
  { categoryCode: 'security', code: 'security_24_7', nameEn: '24/7 Security', nameAr: 'أمن على مدار الساعة', iconName: 'ShieldCheck' },
  { categoryCode: 'security', code: 'cctv', nameEn: 'CCTV Surveillance', nameAr: 'كاميرات مراقبة', iconName: 'Camera' },
  { categoryCode: 'security', code: 'reception', nameEn: 'Reception / Concierge', nameAr: 'استقبال وكونسيرج', iconName: 'BellRing' },
  { categoryCode: 'security', code: 'private_entrance', nameEn: 'Private Entrance', nameAr: 'مدخل خاص', iconName: 'DoorOpen' },
  { categoryCode: 'parking_mobility', code: 'parking', nameEn: 'Parking', nameAr: 'مواقف سيارات', iconName: 'Car' },
  { categoryCode: 'parking_mobility', code: 'elevator', nameEn: 'Elevator', nameAr: 'مصعد', iconName: 'ArrowUpDown' },
  { categoryCode: 'parking_mobility', code: 'accessibility', nameEn: 'Wheelchair Accessibility', nameAr: 'وصول ذوي الإعاقة', iconName: 'Accessibility' },
  { categoryCode: 'utilities_tech', code: 'air_conditioning', nameEn: 'Air Conditioning', nameAr: 'تكييف مركزي', iconName: 'Snowflake' },
  { categoryCode: 'utilities_tech', code: 'fiber_internet', nameEn: 'High-Speed Internet', nameAr: 'إنترنت فائق السرعة', iconName: 'Wifi' },
  { categoryCode: 'utilities_tech', code: 'backup_generator', nameEn: 'Backup Generator', nameAr: 'مولد كهرباء احتياطي', iconName: 'Zap' },
] as const

const DOCUMENT_TYPES: readonly {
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
  { code: 'title_deed', nameEn: 'Title Deed', nameAr: 'صك الملكية', categoryEn: 'Legal', categoryAr: 'قانوني', requiresExpiryDate: false, requiresVerification: true, requiresApproval: true, isMandatory: true, applicableTargets: ['PROPERTY', 'UNIT'] },
  { code: 'building_permit', nameEn: 'Building Permit', nameAr: 'رخصة البناء', categoryEn: 'Regulatory', categoryAr: 'تنظيمي', requiresExpiryDate: true, requiresVerification: true, requiresApproval: true, isMandatory: false, applicableTargets: ['PROPERTY', 'BUILDING'] },
  { code: 'occupancy_certificate', nameEn: 'Occupancy Certificate', nameAr: 'شهادة إشغال / إتمام بناء', categoryEn: 'Regulatory', categoryAr: 'تنظيمي', requiresExpiryDate: false, requiresVerification: true, requiresApproval: true, isMandatory: false, applicableTargets: ['PROPERTY', 'BUILDING'] },
  { code: 'insurance_policy', nameEn: 'Insurance Policy', nameAr: 'وثيقة التأمين', categoryEn: 'Insurance', categoryAr: 'التأمين', requiresExpiryDate: true, requiresVerification: true, requiresApproval: false, isMandatory: false, applicableTargets: ['PROPERTY', 'BUILDING', 'UNIT'] },
  { code: 'tax_certificate', nameEn: 'Tax / Zakat Certificate', nameAr: 'شهادة ضريبية', categoryEn: 'Financial', categoryAr: 'مالي', requiresExpiryDate: true, requiresVerification: true, requiresApproval: false, isMandatory: false, applicableTargets: ['PROPERTY'] },
  { code: 'floor_plan_pdf', nameEn: 'Architectural Floor Plan', nameAr: 'مخطط معماري', categoryEn: 'Technical', categoryAr: 'فني', requiresExpiryDate: false, requiresVerification: false, requiresApproval: false, isMandatory: false, applicableTargets: ['PROPERTY', 'BUILDING', 'UNIT'] },
  { code: 'valuation_report', nameEn: 'Valuation Report', nameAr: 'تقرير التقييم العقاري', categoryEn: 'Valuation', categoryAr: 'التقييم', requiresExpiryDate: true, requiresVerification: true, requiresApproval: true, isMandatory: false, applicableTargets: ['PROPERTY', 'UNIT'] },
  { code: 'management_contract', nameEn: 'Signed Management Contract', nameAr: 'عقد إدارة موقع', categoryEn: 'Legal', categoryAr: 'قانوني', requiresExpiryDate: true, requiresVerification: true, requiresApproval: true, isMandatory: false, applicableTargets: ['AGREEMENT'] },
]

const MEDIA_CATEGORIES = [
  { code: 'exterior', nameEn: 'Exterior', nameAr: 'الواجهة الخارجية', sortOrder: 1 },
  { code: 'interior', nameEn: 'Interior', nameAr: 'التصوير الداخلي', sortOrder: 2 },
  { code: 'floor_plan', nameEn: 'Floor Plan', nameAr: 'المخططات الهندسية', sortOrder: 3 },
  { code: 'amenities', nameEn: 'Amenities', nameAr: 'المرافق', sortOrder: 4 },
  { code: 'aerial', nameEn: 'Aerial / Drone', nameAr: 'تصوير جوي', sortOrder: 5 },
  { code: 'virtual_tour', nameEn: 'Virtual Tour', nameAr: 'جولة افتراضية', sortOrder: 6 },
  { code: 'neighborhood', nameEn: 'Neighborhood', nameAr: 'الحي والموقع', sortOrder: 7 },
] as const

export async function seedPropertiesCatalog(prisma: PrismaClient) {
  // 1. Property Types (global templates: companyId IS NULL)
  for (const pt of PROPERTY_TYPES) {
    const existing = await prisma.propertyTypeConfig.findFirst({
      where: { companyId: null, code: pt.code },
      select: { id: true },
    })
    if (!existing) {
      await prisma.propertyTypeConfig.create({
        data: {
          companyId: null,
          ...pt,
          requiredFields: [...pt.requiredFields],
          isSystem: true,
          isActive: true,
        },
      })
    }
  }

  // 2. Classifications (parent first, then children)
  const classIdByCode = new Map<string, string>()
  for (const cls of CLASSIFICATIONS) {
    const existing = await prisma.propertyClassification.findFirst({
      where: { companyId: null, code: cls.code },
      select: { id: true },
    })
    if (existing) {
      classIdByCode.set(cls.code, existing.id)
      continue
    }
    const created = await prisma.propertyClassification.create({
      data: {
        companyId: null,
        parentId: cls.parentCode ? (classIdByCode.get(cls.parentCode) ?? null) : null,
        code: cls.code,
        nameEn: cls.nameEn,
        nameAr: cls.nameAr,
        sortOrder: cls.sortOrder,
        isActive: true,
      },
    })
    classIdByCode.set(cls.code, created.id)
  }

  // 3. Feature Definitions
  for (const f of FEATURE_DEFS) {
    const existing = await prisma.propertyFeatureDefinition.findFirst({
      where: { companyId: null, code: f.code },
      select: { id: true },
    })
    if (!existing) {
      await prisma.propertyFeatureDefinition.create({
        data: {
          companyId: null,
          categoryEn: f.categoryEn,
          categoryAr: f.categoryAr,
          code: f.code,
          nameEn: f.nameEn,
          nameAr: f.nameAr,
          dataType: f.dataType,
          unitLabel: f.unitLabel,
          applicableTargets: [...f.applicableTargets],
          isRequired: f.isRequired ?? false,
          isActive: true,
          sortOrder: f.sortOrder,
        },
      })
    }
  }

  // 4. Amenity Categories & Definitions
  const amenityCatByCode = new Map<string, string>()
  for (const cat of AMENITY_CATEGORIES) {
    const existing = await prisma.amenityCategory.findFirst({
      where: { companyId: null, code: cat.code },
      select: { id: true },
    })
    if (existing) {
      amenityCatByCode.set(cat.code, existing.id)
      continue
    }
    const created = await prisma.amenityCategory.create({
      data: { companyId: null, ...cat, isActive: true },
    })
    amenityCatByCode.set(cat.code, created.id)
  }

  for (const a of AMENITIES) {
    const categoryId = amenityCatByCode.get(a.categoryCode)
    if (!categoryId) continue
    const existing = await prisma.amenityDefinition.findFirst({
      where: { companyId: null, code: a.code },
      select: { id: true },
    })
    if (!existing) {
      await prisma.amenityDefinition.create({
        data: {
          companyId: null,
          categoryId,
          code: a.code,
          nameEn: a.nameEn,
          nameAr: a.nameAr,
          iconName: a.iconName,
          isActive: true,
        },
      })
    }
  }

  // 5. Document Types
  for (const dt of DOCUMENT_TYPES) {
    const existing = await prisma.propertyDocumentType.findFirst({
      where: { companyId: null, code: dt.code },
      select: { id: true },
    })
    if (!existing) {
      await prisma.propertyDocumentType.create({
        data: {
          companyId: null,
          ...dt,
          applicableTargets: [...dt.applicableTargets],
          isActive: true,
        },
      })
    }
  }

  // 6. Media Categories
  for (const mc of MEDIA_CATEGORIES) {
    const existing = await prisma.propertyMediaCategory.findFirst({
      where: { companyId: null, code: mc.code },
      select: { id: true },
    })
    if (!existing) {
      await prisma.propertyMediaCategory.create({
        data: { companyId: null, ...mc, isActive: true },
      })
    }
  }

  const [propertyTypes, classifications, features, amenityCategories, amenities, docTypes, mediaCategories] =
    await Promise.all([
      prisma.propertyTypeConfig.count({ where: { companyId: null } }),
      prisma.propertyClassification.count({ where: { companyId: null } }),
      prisma.propertyFeatureDefinition.count({ where: { companyId: null } }),
      prisma.amenityCategory.count({ where: { companyId: null } }),
      prisma.amenityDefinition.count({ where: { companyId: null } }),
      prisma.propertyDocumentType.count({ where: { companyId: null } }),
      prisma.propertyMediaCategory.count({ where: { companyId: null } }),
    ])

  return {
    propertyTypes,
    classifications,
    features,
    amenityCategories,
    amenities,
    docTypes,
    mediaCategories,
  }
}

const isDirect = import.meta.url.endsWith(process.argv[1]?.replace(/\\/g, '/') ?? '')
if (isDirect) {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is required for seeding')
  const pool = new Pool({ connectionString })
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })
  seedPropertiesCatalog(prisma)
    .then((summary) => {
      console.log('Property Management catalog seed complete:', summary)
    })
    .catch((err) => {
      console.error('Seed failed:', err)
      process.exitCode = 1
    })
    .finally(async () => {
      await prisma.$disconnect()
      await pool.end()
    })
}
