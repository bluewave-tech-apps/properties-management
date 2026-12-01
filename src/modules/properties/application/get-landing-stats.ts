import type { PropertyRepository } from '../domain'
import type { CustomerCountPort } from '@/modules/customers/domain'
import type { LandingStatsDTO } from './property-dto'

/**
 * Public landing KPIs. Counts only published properties.
 * availableCount = status AVAILABLE; forRentCount = listingType RENT + status AVAILABLE.
 */
export async function getLandingStats(
  properties: PropertyRepository,
  customers: CustomerCountPort,
): Promise<LandingStatsDTO> {
  const [availableCount, forRentCount, customerCount] = await Promise.all([
    properties.count({ status: 'AVAILABLE', publishedOnly: true }),
    properties.count({ status: 'AVAILABLE', listingType: 'RENT', publishedOnly: true }),
    customers.count(),
  ])
  return { availableCount, forRentCount, customerCount }
}
