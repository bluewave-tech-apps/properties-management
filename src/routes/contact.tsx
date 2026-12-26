import { createFileRoute } from '@tanstack/react-router'
import { Card, CardContent } from '@/components/ui/card'
import { ContactForm } from '@/modules/landing/presentation/contact-form'
import { publicEnv } from '@/core/env'

export const Route = createFileRoute('/contact')({ component: ContactPage })

function ContactPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 lg:px-8">
      <div>
        <h1 className="text-4xl font-bold text-foreground">Contact us</h1>
        <p className="mt-4 text-muted-foreground">
          Have a question about a property or our services? Send us a message and we will get back to you.
        </p>
        <Card className="mt-8">
          <CardContent className="space-y-2 p-6 text-sm">
            <div><span className="text-muted-foreground">Email:</span> {publicEnv.PUBLIC_CONTACT_EMAIL || 'hello@example.com'}</div>
            <div><span className="text-muted-foreground">Phone:</span> {publicEnv.PUBLIC_CONTACT_PHONE || '—'}</div>
            <div><span className="text-muted-foreground">Website:</span> {publicEnv.PUBLIC_APP_URL}</div>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardContent className="p-6">
          <ContactForm />
        </CardContent>
      </Card>
    </div>
  )
}
