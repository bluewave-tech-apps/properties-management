import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { PrismaClient } from '../src/generated/prisma/client'
import { seedOrgStaff } from './seed-org-staff'
import { seedPropertiesCatalog } from './seed-properties'
import { seedOwnersModule } from './seed-owners'

async function main() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is required for seeding')

  const pool = new Pool({ connectionString })
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })
  try {
    const summary = await seedOrgStaff(prisma)
    console.log('Seed summary (Org & Staff foundation):', summary)
    const propSummary = await seedPropertiesCatalog(prisma)
    console.log('Seed summary (Property Management catalogs):', propSummary)
    const ownersSummary = await seedOwnersModule(prisma)
    console.log('Seed summary (Owners & Ownership module):', ownersSummary)
  } finally {
    await prisma.$disconnect()
    await pool.end()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
