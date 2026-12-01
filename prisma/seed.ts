import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('DATABASE_URL is required for seeding')

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) })

const images = (n: number) =>
  Array.from({ length: n }, (_, i) => `https://images.unsplash.com/photo-${1600000000000 + i}?w=1200&q=80`)

async function main() {
  await prisma.contactMessage.deleteMany()
  await prisma.property.deleteMany()
  await prisma.customer.deleteMany()

  await prisma.property.createMany({
    data: [
      { title: 'Downtown Loft', description: 'Bright loft near transit', type: 'APARTMENT', listingType: 'RENT', status: 'AVAILABLE', priceCents: 220000, city: 'Austin', bedrooms: 1, bathrooms: 1, areaSqm: 55, imageUrls: images(3), featured: true },
      { title: 'Family House', description: 'Quiet street, large garden', type: 'HOUSE', listingType: 'SALE', status: 'AVAILABLE', priceCents: 45000000, city: 'Austin', bedrooms: 4, bathrooms: 3, areaSqm: 210, imageUrls: images(2), featured: true },
      { title: 'Hillside Villa', description: 'Panoramic views', type: 'VILLA', listingType: 'SALE', status: 'AVAILABLE', priceCents: 89000000, city: 'Denver', bedrooms: 5, bathrooms: 4, areaSqm: 320, imageUrls: images(4), featured: true },
      { title: 'Riverside Studio', description: 'Cozy studio', type: 'APARTMENT', listingType: 'RENT', status: 'AVAILABLE', priceCents: 145000, city: 'Portland', bedrooms: 1, bathrooms: 1, areaSqm: 40, imageUrls: images(2), featured: true },
      { title: 'Old Town Apartment', description: 'Historic building', type: 'APARTMENT', listingType: 'RENT', status: 'RENTED', priceCents: 180000, city: 'Austin', bedrooms: 2, bathrooms: 1, areaSqm: 70, imageUrls: images(1) },
      { title: 'Lakeview Condo', description: 'Sold last month', type: 'APARTMENT', listingType: 'SALE', status: 'SOLD', priceCents: 32000000, city: 'Denver', bedrooms: 3, bathrooms: 2, areaSqm: 120, imageUrls: images(1) },
      { title: 'Commercial Unit', description: 'Retail space', type: 'COMMERCIAL', listingType: 'RENT', status: 'AVAILABLE', priceCents: 900000, city: 'Chicago', bedrooms: null, bathrooms: 2, areaSqm: 400, imageUrls: images(2), featured: true },
      { title: 'Draft Listing', description: 'Hidden from public', type: 'LAND', listingType: 'SALE', status: 'AVAILABLE', priceCents: 10000000, city: 'Austin', bedrooms: null, bathrooms: null, areaSqm: null, imageUrls: [], published: false },
    ],
  })

  await prisma.customer.createMany({
    data: [
      { name: 'Ada Lovelace', email: 'ada@example.com', phone: '+1-555-0101', type: 'INDIVIDUAL', city: 'London' },
      { name: 'Grace Hopper', email: 'grace@example.com', phone: '+1-555-0102', type: 'COMPANY', city: 'New York' },
      { name: 'Alan Turing', email: 'alan@example.com', type: 'INDIVIDUAL', city: 'Manchester' },
      { name: 'Katherine Johnson', email: 'katherine@example.com', type: 'INDIVIDUAL', city: 'Virginia' },
      { name: 'Linus Torvalds', email: 'linus@example.com', type: 'COMPANY', city: 'Portland' },
    ],
  })

  await prisma.contactMessage.createMany({
    data: [
      { name: 'Jane Doe', email: 'jane@example.com', message: 'I am interested in the Downtown Loft.' },
      { name: 'John Smith', email: 'john@example.com', message: 'Do you have properties in Denver?' },
    ],
  })

  const [availableCount, forRentCount, customerCount] = await Promise.all([
    prisma.property.count({ where: { status: 'AVAILABLE', published: true } }),
    prisma.property.count({ where: { status: 'AVAILABLE', listingType: 'RENT', published: true } }),
    prisma.customer.count(),
  ])
  console.log({ availableCount, forRentCount, customerCount })
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
