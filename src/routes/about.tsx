import { createFileRoute } from '@tanstack/react-router'
import { ABOUT, SERVICES } from '@/modules/landing/domain/services'

export const Route = createFileRoute('/about')({ component: AboutPage })

function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold text-emerald-950">{ABOUT.heading}</h1>
      <p className="mt-6 text-lg leading-relaxed text-emerald-900/70">{ABOUT.body}</p>
      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {SERVICES.map((s) => (
          <div key={s.slug} className="rounded-xl border border-emerald-900/10 bg-white p-5">
            <div className="font-semibold text-emerald-900">{s.title}</div>
            <p className="mt-2 text-sm text-emerald-900/60">{s.description}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
