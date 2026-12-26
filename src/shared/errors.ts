export type AppErrorCode =
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'FORBIDDEN'
  | 'UNAUTHORIZED'
  | 'INTERNAL'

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
  static forbidden(message = 'Admin access required', details?: string): AppError {
    return new AppError('FORBIDDEN', message, details)
  }
  static internal(message: string, details?: string): AppError {
    return new AppError('INTERNAL', message, details)
  }
}
