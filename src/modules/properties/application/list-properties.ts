import type {Page, PageRequest, PropertyId} from '@/shared';
import type { PropertyRepository, PropertyFilters } from '../domain'
import { toPropertyDTO  } from './property-dto'
import type {PropertyDTO} from './property-dto';

export async function listProperties(
  repo: PropertyRepository,
  filters: PropertyFilters,
  page: PageRequest,
): Promise<Page<PropertyDTO>> {
  const result = await repo.findMany(filters, page)
  return { ...result, items: result.items.map(toPropertyDTO) }
}

export async function getProperty(
  repo: PropertyRepository,
  id: PropertyId,
): Promise<PropertyDTO | null> {
  const found = await repo.findById(id)
  return found ? toPropertyDTO(found) : null
}
