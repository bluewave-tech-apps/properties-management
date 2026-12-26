import { createFileRoute } from '@tanstack/react-router'
import { ABOUT, SERVICES } from '@/modules/landing/domain/services'

export const Route = createFileRoute('/about')({ component: AboutPage })

function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold text-foreground">{ABOUT.heading}</h1>
      <p className="mt-6 text-lg leading-relaxed text-muted-foreground">{ABOUT.body}</p>
      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {SERVICES.map((s) => (
          <div key={s.slug} className="rounded-xl border border-border bg-surface p-5">
            <div className="font-semibold text-foreground">{s.title}</div>
            <p className="mt-2 text-sm text-muted-foreground">{s.description}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
