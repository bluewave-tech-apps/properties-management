import { Link } from '@tanstack/react-router'
import { Building2 } from 'lucide-react'
import { publicEnv } from '@/core/env'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 font-semibold text-emerald-950">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-700 text-white">
            <Building2 className="h-5 w-5" />
          </span>
          {publicEnv.PUBLIC_SITE_NAME}
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-emerald-900/70 md:flex">
          <Link to="/" className="hover:text-emerald-900">Home</Link>
          <Link to="/properties" className="hover:text-emerald-900">Properties</Link>
          <Link to="/services" className="hover:text-emerald-900">Services</Link>
          <Link to="/about" className="hover:text-emerald-900">About</Link>
          <Link to="/contact" className="hover:text-emerald-900">Contact</Link>
        </nav>
        <Link to="/admin" className="rounded-md border border-emerald-700/30 px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50">
          Admin
        </Link>
      </div>
    </header>
  )
}
