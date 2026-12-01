import type { PropertyRepository } from '../domain'
import { toPropertyDTO  } from './property-dto'
import type {PropertyDTO} from './property-dto';

export async function listFeaturedProperties(
  repo: PropertyRepository,
  limit = 6,
): Promise<PropertyDTO[]> {
  const items = await repo.listFeatured(limit)
  return items.map(toPropertyDTO)
}
