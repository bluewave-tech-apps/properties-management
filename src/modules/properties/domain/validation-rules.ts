/**
 * Pure domain validation rules for the Property Management Module.
 * Zero Prisma or framework dependencies — fully unit-testable.
 */

export interface AreaToleranceCheckResult {
  readonly sourceTotalAreaSqm: number
  readonly resultTotalAreaSqm: number
  readonly areaDiffSqm: number
  readonly areaDiffPercent: number
  readonly tolerancePercent: number
  readonly withinTolerance: boolean
}

export function evaluateAreaTolerance(
  sourceAreasSqm: readonly number[],
  resultAreasSqm: readonly number[],
  tolerancePercent: number,
): AreaToleranceCheckResult {
  const sourceTotal = round2(sourceAreasSqm.reduce((sum, a) => sum + a, 0))
  const resultTotal = round2(resultAreasSqm.reduce((sum, a) => sum + a, 0))
  if (sourceTotal <= 0 || resultTotal <= 0) {
    throw new Error('Source and resulting unit areas must be positive.')
  }
  const diff = round2(resultTotal - sourceTotal)
  const diffPct = Number(((Math.abs(diff) / sourceTotal) * 100).toFixed(3))
  return {
    sourceTotalAreaSqm: sourceTotal,
    resultTotalAreaSqm: resultTotal,
    areaDiffSqm: diff,
    areaDiffPercent: diffPct,
    tolerancePercent,
    withinTolerance: diffPct <= tolerancePercent,
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export interface TransformationShapeInput {
  readonly type: 'SPLIT' | 'MERGE'
  readonly sourceCount: number
  readonly resultCount: number
}

export function validateTransformationShape(input: TransformationShapeInput): string | null {
  if (input.type === 'SPLIT') {
    if (input.sourceCount !== 1) return 'A SPLIT transformation requires exactly 1 source unit.'
    if (input.resultCount < 2) return 'A SPLIT transformation requires at least 2 resulting units.'
  } else {
    if (input.sourceCount < 2) return 'A MERGE transformation requires at least 2 source units.'
    if (input.resultCount !== 1) return 'A MERGE transformation requires exactly 1 resulting unit.'
  }
  return null
}

/**
 * Checks whether active ownership percentages plus a new/updated share stay <= 100%.
 */
export function validateOwnershipTotal(existingActivePercentages: readonly number[], incomingPercentage: number): {
  valid: boolean
  projectedTotal: number
} {
  if (incomingPercentage <= 0 || incomingPercentage > 100) {
    return { valid: false, projectedTotal: incomingPercentage }
  }
  const current = existingActivePercentages.reduce((sum, p) => sum + p, 0)
  const projectedTotal = round2(current + incomingPercentage)
  return { valid: projectedTotal <= 100, projectedTotal }
}

export interface DateRange {
  readonly startDate: Date
  readonly endDate: Date
}

export function doDateRangesOverlap(a: DateRange, b: DateRange): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate
}

export interface ScopeTarget {
  readonly targetType: 'PROPERTY' | 'BUILDING' | 'UNIT' | 'AGREEMENT' | 'OWNER' | 'TRANSFER' | 'JOINT_GROUP'
  readonly propertyId?: string | null
  readonly buildingId?: string | null
  readonly unitId?: string | null
}

export function doAgreementScopesConflict(a: ScopeTarget, b: ScopeTarget): boolean {
  if (a.targetType !== b.targetType) return false
  if (a.targetType === 'PROPERTY') return Boolean(a.propertyId && a.propertyId === b.propertyId)
  if (a.targetType === 'BUILDING') return Boolean(a.buildingId && a.buildingId === b.buildingId)
  if (a.targetType === 'UNIT') return Boolean(a.unitId && a.unitId === b.unitId)
  return false
}

/**
 * Pure check for whether a property type permits a building or direct unit.
 */
export function validatePropertyStructure(
  rules: {
    readonly allowsBuildings: boolean
    readonly allowsDirectUnits: boolean
    readonly requiresFloors: boolean
  },
  attempt: {
    readonly action: 'ADD_BUILDING' | 'ADD_DIRECT_UNIT' | 'ADD_BUILDING_UNIT'
    readonly hasFloor?: boolean
  },
): string | null {
  if (attempt.action === 'ADD_BUILDING' && !rules.allowsBuildings) {
    return 'This property type does not allow buildings.'
  }
  if (attempt.action === 'ADD_DIRECT_UNIT' && !rules.allowsDirectUnits) {
    return 'This property type does not allow direct units without a building.'
  }
  if (attempt.action === 'ADD_BUILDING_UNIT' && rules.requiresFloors && !attempt.hasFloor) {
    return 'This property type requires selecting a floor for units inside a building.'
  }
  return null
}

/**
 * Separation of Duties helper: creator cannot self-approve unless Platform Super Admin.
 */
export function canUserApproveRecord(params: {
  readonly actorUserId: string
  readonly creatorUserId: string | null
  readonly isPlatformSuperAdmin: boolean
}): boolean {
  if (params.isPlatformSuperAdmin) return true
  if (!params.creatorUserId) return true
  return params.actorUserId !== params.creatorUserId
}

export function isValidFeatureValue(
  dataType: 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'DATE',
  value: {
    readonly valueText?: string | null
    readonly valueNumber?: number | null
    readonly valueBoolean?: boolean | null
    readonly valueDate?: string | null
  },
): boolean {
  switch (dataType) {
    case 'TEXT':
      return typeof value.valueText === 'string' && value.valueText.trim().length > 0
    case 'NUMBER':
      return typeof value.valueNumber === 'number' && Number.isFinite(value.valueNumber)
    case 'BOOLEAN':
      return typeof value.valueBoolean === 'boolean'
    case 'DATE':
      return typeof value.valueDate === 'string' && !Number.isNaN(Date.parse(value.valueDate))
  }
}

export function validateValuationAmount(amount: number): boolean {
  return Number.isFinite(amount) && amount > 0
}
