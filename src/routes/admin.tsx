import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { Building2, Home, Users, LayoutDashboard } from 'lucide-react'
import { publicEnv } from '@/core/env'

export const Route = createFileRoute('/admin')({ component: AdminLayout })

function AdminLayout() {
  return (
    <div className="min-h-screen bg-[#f6faf7]">
      <header className="border-b border-emerald-900/10 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/admin" className="flex items-center gap-2 font-semibold text-emerald-950">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-700 text-white"><Building2 className="h-5 w-5" /></span>
            {publicEnv.PUBLIC_SITE_NAME} <span className="text-sm font-normal text-emerald-900/50">/ Admin</span>
          </Link>
          <Link to="/" className="text-sm font-medium text-emerald-700 hover:underline">View site</Link>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl gap-8 px-4 py-8 sm:px-6">
        <aside className="w-48 shrink-0">
          <nav className="flex flex-col gap-1 text-sm">
            <Link to="/admin" className="flex items-center gap-2 rounded-md px-3 py-2 text-emerald-900 hover:bg-emerald-50 [&.active]:bg-emerald-100 [&.active]:font-semibold">
              <LayoutDashboard className="h-4 w-4" /> Dashboard
            </Link>
            <Link to="/admin/properties" className="flex items-center gap-2 rounded-md px-3 py-2 text-emerald-900 hover:bg-emerald-50 [&.active]:bg-emerald-100 [&.active]:font-semibold">
              <Home className="h-4 w-4" /> Properties
            </Link>
            <Link to="/admin/customers" className="flex items-center gap-2 rounded-md px-3 py-2 text-emerald-900 hover:bg-emerald-50 [&.active]:bg-emerald-100 [&.active]:font-semibold">
              <Users className="h-4 w-4" /> Customers
            </Link>
          </nav>
        </aside>
        <div className="min-w-0 flex-1"><Outlet /></div>
      </div>
    </div>
  )
}
