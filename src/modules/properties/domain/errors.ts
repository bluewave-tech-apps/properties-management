import { AppError } from '@/shared'

export class PropertyNotFoundError extends AppError {
  constructor(id: string) {
    super('NOT_FOUND', `Property not found: ${id}`, JSON.stringify({ id }))
    this.name = 'PropertyNotFoundError'
  }
}
