import { describe, it, expect } from 'vitest'
import {
  canUserApproveRecord,
  doAgreementScopesConflict,
  doDateRangesOverlap,
  evaluateAreaTolerance,
  isValidFeatureValue,
  validateOwnershipTotal,
  validatePropertyStructure,
  validateTransformationShape,
  validateValuationAmount,
} from './validation-rules'

describe('Property Management domain validation rules', () => {
  it('validates split/merge area tolerance accurately', () => {
    const pass = evaluateAreaTolerance([200], [100, 99], 2)
    expect(pass.withinTolerance).toBe(true)
    expect(pass.areaDiffSqm).toBe(-1)
    expect(pass.areaDiffPercent).toBe(0.5)

    const fail = evaluateAreaTolerance([200], [100, 80], 2)
    expect(fail.withinTolerance).toBe(false)
    expect(fail.areaDiffPercent).toBe(10)
  })

  it('rejects invalid transformation shapes', () => {
    expect(validateTransformationShape({ type: 'SPLIT', sourceCount: 1, resultCount: 2 })).toBeNull()
    expect(validateTransformationShape({ type: 'SPLIT', sourceCount: 2, resultCount: 2 })).toMatch(/1 source/)
    expect(validateTransformationShape({ type: 'SPLIT', sourceCount: 1, resultCount: 1 })).toMatch(/at least 2/)
    expect(validateTransformationShape({ type: 'MERGE', sourceCount: 2, resultCount: 1 })).toBeNull()
    expect(validateTransformationShape({ type: 'MERGE', sourceCount: 1, resultCount: 1 })).toMatch(/at least 2/)
  })

  it('enforces ownership percentage cap <= 100%', () => {
    expect(validateOwnershipTotal([60], 40)).toEqual({ valid: true, projectedTotal: 100 })
    expect(validateOwnershipTotal([60], 45)).toEqual({ valid: false, projectedTotal: 105 })
    expect(validateOwnershipTotal([], 0).valid).toBe(false)
    expect(validateOwnershipTotal([], 101).valid).toBe(false)
  })

  it('detects management agreement date & scope conflicts', () => {
    const a = { startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31') }
    const b = { startDate: new Date('2026-06-01'), endDate: new Date('2027-05-31') }
    const c = { startDate: new Date('2027-01-01'), endDate: new Date('2027-12-31') }
    expect(doDateRangesOverlap(a, b)).toBe(true)
    expect(doDateRangesOverlap(a, c)).toBe(false)

    expect(
      doAgreementScopesConflict(
        { targetType: 'PROPERTY', propertyId: 'p1' },
        { targetType: 'PROPERTY', propertyId: 'p1' },
      ),
    ).toBe(true)
    expect(
      doAgreementScopesConflict(
        { targetType: 'PROPERTY', propertyId: 'p1' },
        { targetType: 'UNIT', unitId: 'u1' },
      ),
    ).toBe(false)
  })

  it('enforces property type structural rules', () => {
    expect(
      validatePropertyStructure(
        { allowsBuildings: false, allowsDirectUnits: true, requiresFloors: false },
        { action: 'ADD_BUILDING' },
      ),
    ).toMatch(/does not allow buildings/)
    expect(
      validatePropertyStructure(
        { allowsBuildings: true, allowsDirectUnits: false, requiresFloors: true },
        { action: 'ADD_DIRECT_UNIT' },
      ),
    ).toMatch(/direct units/)
    expect(
      validatePropertyStructure(
        { allowsBuildings: true, allowsDirectUnits: false, requiresFloors: true },
        { action: 'ADD_BUILDING_UNIT', hasFloor: false },
      ),
    ).toMatch(/requires selecting a floor/)
    expect(
      validatePropertyStructure(
        { allowsBuildings: true, allowsDirectUnits: false, requiresFloors: true },
        { action: 'ADD_BUILDING_UNIT', hasFloor: true },
      ),
    ).toBeNull()
  })

  it('enforces creator != approver Separation of Duties', () => {
    expect(canUserApproveRecord({ actorUserId: 'u1', creatorUserId: 'u1', isPlatformSuperAdmin: false })).toBe(false)
    expect(canUserApproveRecord({ actorUserId: 'u2', creatorUserId: 'u1', isPlatformSuperAdmin: false })).toBe(true)
    expect(canUserApproveRecord({ actorUserId: 'u1', creatorUserId: 'u1', isPlatformSuperAdmin: true })).toBe(true)
  })

  it('validates typed feature values and positive valuation amounts', () => {
    expect(isValidFeatureValue('TEXT', { valueText: 'Super Deluxe' })).toBe(true)
    expect(isValidFeatureValue('TEXT', { valueText: '   ' })).toBe(false)
    expect(isValidFeatureValue('NUMBER', { valueNumber: 3.5 })).toBe(true)
    expect(isValidFeatureValue('NUMBER', { valueNumber: NaN })).toBe(false)
    expect(isValidFeatureValue('BOOLEAN', { valueBoolean: false })).toBe(true)
    expect(isValidFeatureValue('DATE', { valueDate: '2026-12-26' })).toBe(true)
    expect(validateValuationAmount(1000)).toBe(true)
    expect(validateValuationAmount(0)).toBe(false)
    expect(validateValuationAmount(-500)).toBe(false)
  })
})
