import { Link } from '@tanstack/react-router'
import { publicEnv } from '@/core/env'

export function SiteFooter() {
  return (
    <footer className="border-t border-emerald-900/10 bg-emerald-950 text-emerald-50">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <div className="mb-2 text-lg font-semibold">{publicEnv.PUBLIC_SITE_NAME}</div>
          <p className="text-sm text-emerald-100/70">Helping you find a place to call home.</p>
        </div>
        <div className="text-sm">
          <div className="mb-2 font-semibold">Explore</div>
          <div className="flex flex-col gap-1 text-emerald-100/70">
            <Link to="/properties">Properties</Link>
            <Link to="/services">Services</Link>
            <Link to="/about">About us</Link>
            <Link to="/contact">Contact us</Link>
          </div>
        </div>
        <div className="text-sm">
          <div className="mb-2 font-semibold">Get in touch</div>
          <p className="text-emerald-100/70">{publicEnv.PUBLIC_CONTACT_EMAIL || 'hello@example.com'}</p>
          <p className="text-emerald-100/70">{publicEnv.PUBLIC_CONTACT_PHONE}</p>
        </div>
      </div>
      <div className="border-t border-emerald-900/30 py-5 text-center text-xs text-emerald-100/50">
        © {new Date().getFullYear()} {publicEnv.PUBLIC_SITE_NAME}. All rights reserved.
      </div>
    </footer>
  )
}
