import { AppError, ok, err   } from '@/shared'
import type {Result, PropertyId} from '@/shared';
import type { PropertyRepository, CreatePropertyData, UpdatePropertyData } from '../domain'
import { PropertyNotFoundError } from '../domain'
import { toPropertyDTO  } from './property-dto'
import type {PropertyDTO} from './property-dto';

export async function createPropertyUseCase(
  repo: PropertyRepository,
  data: CreatePropertyData,
): Promise<Result<PropertyDTO, AppError>> {
  if (!data.title.trim()) return err(AppError.validation('title is required'))
  if (!Number.isInteger(data.priceCents) || data.priceCents < 0)
    return err(AppError.validation('priceCents must be a non-negative integer'))
  const created = await repo.create(data)
  return ok(toPropertyDTO(created))
}

export async function updatePropertyUseCase(
  repo: PropertyRepository,
  id: PropertyId,
  data: UpdatePropertyData,
): Promise<Result<PropertyDTO, AppError>> {
  if (data.priceCents != null && (!Number.isInteger(data.priceCents) || data.priceCents < 0))
    return err(AppError.validation('priceCents must be a non-negative integer'))
  const updated = await repo.update(id, data)
  if (!updated) return err(new PropertyNotFoundError(id))
  return ok(toPropertyDTO(updated))
}

export async function deletePropertyUseCase(
  repo: PropertyRepository,
  id: PropertyId,
): Promise<Result<true, AppError>> {
  const deleted = await repo.delete(id)
  if (!deleted) return err(new PropertyNotFoundError(id))
  return ok(true)
}
