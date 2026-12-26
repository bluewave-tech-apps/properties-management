import { describe, it, expect } from 'vitest'
import {
  canAssignRoleRank,
  computeEffectivePermissions,
  evaluateCanAccessResource,
  evaluateHasAllPermissions,
  evaluateHasAnyPermission,
  evaluateHasPermission,
  isDateWithinWindow,
} from './rbac-engine'
import type { EffectiveScopeEntry } from './rbac-engine'
import { redactSensitiveValues } from '@/modules/audit/application/audit-service'

describe('RBAC engine — effective permissions & precedence', () => {
  it('merges role permissions and GRANT overrides', () => {
    const perms = computeEffectivePermissions({
      isAccountActive: true,
      isEmployeeTerminatedRevoked: false,
      isPlatformSuperAdmin: false,
      rolePermissions: ['organization.company.view', 'employees.employee.view'],
      overrides: [{ permissionCode: 'employees.employee.create', effect: 'GRANT', isActive: true }],
    })
    expect(evaluateHasPermission(perms, 'organization.company.view')).toBe(true)
    expect(evaluateHasPermission(perms, 'employees.employee.create')).toBe(true)
    expect(evaluateHasAllPermissions(perms, ['organization.company.view', 'employees.employee.create'])).toBe(true)
    expect(evaluateHasAnyPermission(perms, ['rbac.role.delete', 'employees.employee.view'])).toBe(true)
  })

  it('enforces DENY override precedence over GRANT override and role permissions', () => {
    const perms = computeEffectivePermissions({
      isAccountActive: true,
      isEmployeeTerminatedRevoked: false,
      isPlatformSuperAdmin: false,
      rolePermissions: ['employees.employee.delete'],
      overrides: [
        { permissionCode: 'employees.employee.delete', effect: 'GRANT', isActive: true },
        { permissionCode: 'employees.employee.delete', effect: 'DENY', isActive: true },
      ],
    })
    expect(evaluateHasPermission(perms, 'employees.employee.delete')).toBe(false)
  })

  it('denies all permissions when account is inactive or employee is terminated', () => {
    expect(
      computeEffectivePermissions({
        isAccountActive: false,
        isEmployeeTerminatedRevoked: false,
        isPlatformSuperAdmin: true,
        rolePermissions: ['organization.company.view'],
        overrides: [],
      }).size,
    ).toBe(0)

    expect(
      computeEffectivePermissions({
        isAccountActive: true,
        isEmployeeTerminatedRevoked: true,
        isPlatformSuperAdmin: false,
        rolePermissions: ['organization.company.view'],
        overrides: [{ permissionCode: 'employees.employee.view', effect: 'GRANT', isActive: true }],
      }).size,
    ).toBe(0)
  })

  it('ignores inactive overrides', () => {
    const perms = computeEffectivePermissions({
      isAccountActive: true,
      isEmployeeTerminatedRevoked: false,
      isPlatformSuperAdmin: false,
      rolePermissions: ['organization.company.view'],
      overrides: [{ permissionCode: 'organization.company.view', effect: 'DENY', isActive: false }],
    })
    expect(perms.has('organization.company.view')).toBe(true)
  })
})

describe('RBAC engine — date windows & anti-escalation', () => {
  it('evaluates inclusive effective date ranges', () => {
    const asOf = new Date('2026-06-15T12:00:00Z')
    expect(isDateWithinWindow(new Date('2026-06-01'), new Date('2026-06-30'), asOf)).toBe(true)
    expect(isDateWithinWindow(new Date('2026-06-16'), null, asOf)).toBe(false)
    expect(isDateWithinWindow(new Date('2026-06-01'), new Date('2026-06-14'), asOf)).toBe(false)
    expect(isDateWithinWindow(new Date('2026-06-15'), new Date('2026-06-15'), asOf)).toBe(true)
  })

  it('blocks privilege escalation on role hierarchy rank', () => {
    expect(canAssignRoleRank(false, 25, 40)).toBe(true)
    expect(canAssignRoleRank(false, 25, 25)).toBe(true)
    expect(canAssignRoleRank(false, 25, 0)).toBe(false)
    expect(canAssignRoleRank(false, 40, 20)).toBe(false)
    expect(canAssignRoleRank(true, 0, 0)).toBe(true)
  })
})

describe('Data Scope evaluator', () => {
  const companyA = 'comp-a'
  const companyB = 'comp-b'
  const branchScope: EffectiveScopeEntry = {
    id: 's1',
    companyId: companyA,
    scopeType: 'BRANCH',
    branchId: 'br-1',
    departmentId: null,
    teamId: null,
    propertyId: null,
    unitId: null,
    includeChildren: true,
    inheritToDescendants: true,
    roleCode: 'branch_manager',
  }

  const deptScope: EffectiveScopeEntry = {
    ...branchScope,
    id: 's2',
    scopeType: 'DEPARTMENT',
    branchId: null,
    departmentId: 'dept-sales',
  }

  it('enforces company boundaries and branch scope', () => {
    expect(
      evaluateCanAccessResource(
        [branchScope],
        { companyId: companyA, branchId: 'br-1' },
        { userProfileId: 'u1', employeeId: 'e1', isPlatformAdmin: false },
      ),
    ).toBe(true)
    expect(
      evaluateCanAccessResource(
        [branchScope],
        { companyId: companyA, branchId: 'br-2' },
        { userProfileId: 'u1', employeeId: 'e1', isPlatformAdmin: false },
      ),
    ).toBe(false)
    expect(
      evaluateCanAccessResource(
        [branchScope],
        { companyId: companyB, branchId: 'br-1' },
        { userProfileId: 'u1', employeeId: 'e1', isPlatformAdmin: false },
      ),
    ).toBe(false)
  })

  it('supports department subtree inheritance via materialized path', () => {
    const deptPaths = new Map([['dept-sales', '/dept-sales/']])
    expect(
      evaluateCanAccessResource(
        [deptScope],
        { companyId: companyA, departmentId: 'dept-res', departmentPath: '/dept-sales/dept-res/' },
        { userProfileId: 'u1', employeeId: 'e1', isPlatformAdmin: false, departmentPaths: deptPaths },
      ),
    ).toBe(true)
    expect(
      evaluateCanAccessResource(
        [deptScope],
        { companyId: companyA, departmentId: 'dept-fin', departmentPath: '/dept-fin/' },
        { userProfileId: 'u1', employeeId: 'e1', isPlatformAdmin: false, departmentPaths: deptPaths },
      ),
    ).toBe(false)
  })

  it('supports own-records and assigned-records scopes', () => {
    const ownScope: EffectiveScopeEntry = { ...branchScope, scopeType: 'OWN_RECORDS', branchId: null }
    const assignedScope: EffectiveScopeEntry = { ...branchScope, scopeType: 'ASSIGNED_RECORDS', branchId: null }

    expect(
      evaluateCanAccessResource(
        [ownScope],
        { companyId: companyA, ownerUserId: 'u1' },
        { userProfileId: 'u1', employeeId: 'e1', isPlatformAdmin: false },
      ),
    ).toBe(true)
    expect(
      evaluateCanAccessResource(
        [ownScope],
        { companyId: companyA, ownerUserId: 'u2' },
        { userProfileId: 'u1', employeeId: 'e1', isPlatformAdmin: false },
      ),
    ).toBe(false)
    expect(
      evaluateCanAccessResource(
        [assignedScope],
        { companyId: companyA, assignedEmployeeIds: ['e1', 'e9'] },
        { userProfileId: 'u1', employeeId: 'e1', isPlatformAdmin: false },
      ),
    ).toBe(true)
  })
})

describe('Audit log secret redaction', () => {
  it('recursively masks passwords, tokens, secrets, and tokenHash', () => {
    const out = redactSensitiveValues({
      email: 'alice@example.com',
      password: 'super-secret-value',
      nested: {
        tokenHash: 'abc123',
        authorization: 'Bearer xyz',
        apiKey: 'sk-test',
        safeField: 'keep-me',
      },
    })
    expect(out).toEqual({
      email: 'alice@example.com',
      password: '[REDACTED]',
      nested: {
        tokenHash: '[REDACTED]',
        authorization: '[REDACTED]',
        apiKey: '[REDACTED]',
        safeField: 'keep-me',
      },
    })
  })
})
