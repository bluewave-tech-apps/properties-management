export type AppErrorCode =
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'FORBIDDEN'
  | 'UNAUTHORIZED'
  | 'INTERNAL'
  | 'COMPANY_CODE_ALREADY_EXISTS'
  | 'COMPANY_CODE_IMMUTABLE'
  | 'BRANCH_CODE_ALREADY_EXISTS'
  | 'BRANCH_COMPANY_MISMATCH'
  | 'HEAD_OFFICE_CONFLICT'
  | 'DEPARTMENT_CODE_ALREADY_EXISTS'
  | 'DEPARTMENT_CIRCULAR_REFERENCE'
  | 'ACTIVE_EMPLOYEE_DEPENDENCY'
  | 'EMPLOYEE_NUMBER_ALREADY_EXISTS'
  | 'EMPLOYEE_INACTIVE'
  | 'TEAM_CODE_ALREADY_EXISTS'
  | 'USER_ALREADY_LINKED'
  | 'ACCOUNT_SUSPENDED'
  | 'INVITATION_EXPIRED'
  | 'INVITATION_INVALID'
  | 'ROLE_COMPANY_MISMATCH'
  | 'ROLE_SYSTEM_PROTECTED'
  | 'PRIVILEGE_ESCALATION_DENIED'
  | 'SCOPE_OUTSIDE_COMPANY'
  | 'SCOPE_CONFLICT'
  | 'INSUFFICIENT_PERMISSION'
  | 'ASSIGNMENT_DATE_CONFLICT'
  | 'PROPERTY_ARCHIVED'
  | 'PROPERTY_INACTIVE'
  | 'PROPERTY_NOT_PUBLISHABLE'
  | 'UNIT_HAS_ACTIVE_OBLIGATIONS'
  | 'VALUATION_IMMUTABLE'
  | 'MEDIA_NOT_APPROVED'
  | 'MEDIA_INTERNAL'
  | 'SOD_VIOLATION'
  | 'INVALID_STATE'
  | 'OWNER_DUPLICATE_DETECTED'
  | 'OWNER_ARCHIVED'
  | 'OWNERSHIP_EXCEEDS_100'
  | 'OWNERSHIP_OVERLAP'
  | 'CROSS_LEVEL_OWNERSHIP_CONFLICT'
  | 'OWNERSHIP_IMMUTABLE'
  | 'TRANSFER_EXCEEDS_SHARE'
  | 'TRANSFER_IMMUTABLE'
  | 'AGREEMENT_VERSION_IMMUTABLE'
  | 'LEDGER_IMMUTABLE'
  | 'STATEMENT_IMMUTABLE'
  | 'PAYOUT_EXCEEDS_BALANCE'
  | 'PAYOUT_DUPLICATE'
  | 'PAYOUT_IMMUTABLE'
  | 'DOCUMENT_RETENTION_LOCKED'

export class AppError extends Error {
  readonly code: AppErrorCode
  /** Serializable details only (server functions return across the wire). */
  readonly details?: string
  declare cause?: string

  constructor(code: AppErrorCode, message: string, details?: string) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.details = details
  }

  static validation(message: string, details?: string): AppError {
    return new AppError('VALIDATION', message, details)
  }
  static notFound(message: string, details?: string): AppError {
    return new AppError('NOT_FOUND', message, details)
  }
  static conflict(message: string, details?: string): AppError {
    return new AppError('CONFLICT', message, details)
  }
  static unauthorized(message = 'Authentication required', details?: string): AppError {
    return new AppError('UNAUTHORIZED', message, details)
  }
  static forbidden(message = 'Insufficient permissions', details?: string): AppError {
    return new AppError('FORBIDDEN', message, details)
  }
  static internal(message: string, details?: string): AppError {
    return new AppError('INTERNAL', message, details)
  }
  static domain(code: AppErrorCode, message: string, details?: string): AppError {
    return new AppError(code, message, details)
  }
}
