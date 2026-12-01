import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { queryKeys } from '@/core/query/query-keys'
import { getLandingStatsFn, listFeaturedPropertiesFn } from '@/modules/properties/interface/server-fns'
import { LandingStats } from '@/modules/landing/presentation/landing-stats'
import { PropertyCard } from '@/modules/landing/presentation/property-card'
import { ServiceCards } from '@/modules/landing/presentation/service-cards'
import { ABOUT } from '@/modules/landing/domain/services'

const FEATURED_LIMIT = 6

export const Route = createFileRoute('/')({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData({
        queryKey: queryKeys.landingStats,
        queryFn: () => getLandingStatsFn(),
      }),
      context.queryClient.ensureQueryData({
        queryKey: queryKeys.featuredProperties(FEATURED_LIMIT),
        queryFn: () => listFeaturedPropertiesFn({ data: { limit: FEATURED_LIMIT } }),
      }),
    ])
  },
  component: Home,
})

function Home() {
  const stats = useQuery({ queryKey: queryKeys.landingStats, queryFn: () => getLandingStatsFn() })
  const featured = useQuery({
    queryKey: queryKeys.featuredProperties(FEATURED_LIMIT),
    queryFn: () => listFeaturedPropertiesFn({ data: { limit: FEATURED_LIMIT } }),
  })

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-700 text-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="max-w-2xl">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-200">Properties, made simple</p>
            <h1 className="text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
              Find a place that feels like yours.
            </h1>
            <p className="mt-6 text-lg text-emerald-100/85">
              Explore curated homes for rent and sale, backed by a team that puts your needs first.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg">
                <Link to="/properties" className="flex items-center gap-2">
                  <Search className="h-4 w-4" /> Browse properties
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10">
                <Link to="/contact" className="flex items-center gap-2">
                  Talk to us <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-20 px-4 py-16 sm:px-6 lg:px-8">
        {stats.data ? (
          <LandingStats stats={stats.data} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-emerald-900/10" />)}
          </div>
        )}

        <section>
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold text-emerald-950">Featured properties</h2>
              <p className="mt-1 text-sm text-emerald-900/60">A selection of what is available right now.</p>
            </div>
            <Link to="/properties" className="hidden text-sm font-medium text-emerald-700 hover:underline sm:block">
              View all →
            </Link>
          </div>
          {featured.data && featured.data.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.data.map((p) => <PropertyCard key={p.id} property={p} />)}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-emerald-900/20 p-10 text-center text-emerald-900/60">
              No featured properties yet. Check back soon.
            </p>
          )}
        </section>

        <section>
          <h2 className="mb-6 text-3xl font-bold text-emerald-950">What we do</h2>
          <ServiceCards />
        </section>

        <section id="about" className="grid gap-6 rounded-2xl bg-emerald-900/5 p-8 md:grid-cols-2 md:p-12">
          <div>
            <h2 className="text-3xl font-bold text-emerald-950">{ABOUT.heading}</h2>
            <p className="mt-4 text-emerald-900/70">{ABOUT.body}</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[['Trusted', 'Local expertise'], ['Transparent', 'No surprises'], ['Personal', 'People first'], ['Fast', 'Smooth closings']].map(([title, desc]) => (
              <div key={title} className="rounded-lg bg-white p-4 shadow-sm">
                <div className="font-semibold text-emerald-900">{title}</div>
                <div className="text-sm text-emerald-900/60">{desc}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-emerald-900 p-8 text-center text-white md:p-12">
          <h2 className="text-3xl font-bold">Ready to make a move?</h2>
          <p className="mx-auto mt-3 max-w-xl text-emerald-100/80">Tell us what you are looking for and our team will get back to you.</p>
          <Button size="lg" variant="secondary" className="mt-6 bg-white text-emerald-900 hover:bg-emerald-50">
            <Link to="/contact">Contact us</Link>
          </Button>
        </section>
      </div>
    </>
  )
}
