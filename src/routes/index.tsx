import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ArrowRight, Search, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { getSiteName } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { getLandingStatsFn, listFeaturedPropertiesFn } from '@/modules/properties/interface/server-fns'
import { LandingStats } from '@/modules/landing/presentation/landing-stats'
import { PropertyCard } from '@/modules/landing/presentation/property-card'
import { ServiceCards } from '@/modules/landing/presentation/service-cards'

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
  const { t } = useTranslation(['public', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(t('meta.defaultTitle', { siteName }))

  const stats = useQuery({ queryKey: queryKeys.landingStats, queryFn: () => getLandingStatsFn() })
  const featured = useQuery({
    queryKey: queryKeys.featuredProperties(FEATURED_LIMIT),
    queryFn: () => listFeaturedPropertiesFn({ data: { limit: FEATURED_LIMIT } }),
  })

  const pillars = [
    {
      title: t('home.pillars.trustedTitle'),
      desc: t('home.pillars.trustedDesc'),
      bg: 'bg-tint-butter text-tint-butter-ink',
    },
    {
      title: t('home.pillars.transparentTitle'),
      desc: t('home.pillars.transparentDesc'),
      bg: 'bg-cobalt-soft text-cobalt-ink',
    },
    {
      title: t('home.pillars.personalTitle'),
      desc: t('home.pillars.personalDesc'),
      bg: 'bg-tint-teal text-tint-teal-ink',
    },
    {
      title: t('home.pillars.fastTitle'),
      desc: t('home.pillars.fastDesc'),
      bg: 'bg-tint-rose text-tint-rose-ink',
    },
  ]

  return (
    <>
      <section className="hero-canvas-glow relative overflow-hidden border-b border-border">
        <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl"
          >
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-canary/70 bg-canary-soft px-3.5 py-1 text-xs font-semibold text-ink-deep dark:text-canary">
              <Sparkles className="h-3.5 w-3.5 text-ember" />
              <span>{t('home.badge')}</span>
            </div>
            <h1 className="font-display text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-ink-deep dark:text-foreground sm:text-5xl lg:text-6xl">
              {t('home.heroTitle')}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t('home.heroSubtitle')}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link to="/properties">
                  <Search className="h-4 w-4" /> {t('home.browseProperties')}
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/contact">
                  {t('home.contactTeam')} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] space-y-16 px-4 py-14 sm:space-y-20 sm:px-6 sm:py-18 lg:px-8">
        {stats.data ? (
          <LandingStats stats={stats.data} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-surface-subtle" />
            ))}
          </div>
        )}

        <section>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {t('home.featuredTitle')}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{t('home.featuredSubtitle')}</p>
            </div>
            <Link
              to="/properties"
              className="inline-flex items-center gap-1 text-sm font-medium text-cobalt hover:underline"
            >
              {t('home.viewAll')} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </div>
          {featured.data && featured.data.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featured.data.map((p) => (
                <PropertyCard key={p.id} property={p} />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-hairline-strong bg-surface/70 p-10 text-center text-muted-foreground">
              {t('home.noFeatured')}
            </p>
          )}
        </section>

        <section>
          <div className="mb-6">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {t('home.servicesTitle')}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t('home.servicesSubtitle')}</p>
          </div>
          <ServiceCards />
        </section>

        <section
          id="about"
          className="grid gap-8 rounded-2xl border border-border bg-surface p-6 shadow-mistral-sm md:grid-cols-2 md:p-10 lg:p-12"
        >
          <div>
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-cobalt-soft px-3 py-1 text-xs font-semibold text-cobalt-ink">
              {t('home.whyWorkWithUs')}
            </div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {t('about.heading')}
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">{t('about.body')}</p>
          </div>
          <div className="grid grid-cols-2 gap-3.5">
            {pillars.map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-border bg-background p-4 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <span
                  className={`mb-2 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${item.bg}`}
                >
                  {item.title}
                </span>
                <div className="text-sm font-medium text-foreground">{item.desc}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="relative overflow-hidden rounded-2xl bg-[#050038] p-8 text-center text-white shadow-mistral-md sm:p-12">
          <div className="pointer-events-none absolute -end-20 -top-20 h-56 w-56 rounded-full bg-canary/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -start-16 h-60 w-60 rounded-full bg-cobalt/25 blur-3xl" />
          <div className="relative">
            <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-4xl">
              {t('home.ctaTitle')}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-white/75 sm:text-base">
              {t('home.ctaSubtitle')}
            </p>
            <Button asChild size="lg" variant="canary" className="mt-7">
              <Link to="/contact">
                {t('home.ctaButton')} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </>
  )
}
