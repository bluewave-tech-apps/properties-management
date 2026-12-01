export interface Service {
  readonly slug: string
  readonly title: string
  readonly description: string
}

/** Static company content — rent/sell/buy. Not database-backed by design. */
export const SERVICES: readonly Service[] = [
  {
    slug: 'rent',
    title: 'Rent',
    description: 'Find your next home from our verified rental listings — flexible terms and trusted landlords.',
  },
  {
    slug: 'sell',
    title: 'Sell',
    description: 'Sell with confidence. We price, market, and close so you get the best value for your property.',
  },
  {
    slug: 'buy',
    title: 'Buy',
    description: 'Browse curated homes and get expert guidance from first viewing to final signature.',
  },
] as const

export interface AboutSection {
  readonly heading: string
  readonly body: string
}

export const ABOUT: AboutSection = {
  heading: 'About us',
  body: 'We connect people with places they love. With years of local expertise and a client-first approach, our team makes renting, buying, and selling straightforward and transparent.',
} as const
