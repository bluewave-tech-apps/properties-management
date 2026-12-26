import { createFileRoute } from '@tanstack/react-router'
import { FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { exportOwnersExcelFn } from '@/modules/owners/interface/owners-fns'
import { exportOwnershipReportExcelFn } from '@/modules/owners/interface/financials-docs-fns'
import { downloadBase64File } from '@/modules/owners/presentation/owner-download'

export const Route = createFileRoute('/admin/owners/reports')({
  component: OwnersReportsPage,
})

function OwnersReportsPage() {
  const { adminUser } = Route.useRouteContext()
  const canExport = hasClientPermission(adminUser, 'owners.report.export')

  const run = async (fn: () => Promise<{ base64: string; fileName: string; mimeType: string }>) => {
    try {
      const file = await fn()
      downloadBase64File(file)
      toast.success(`Downloaded ${file.fileName}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owners & Ownership Reports"
        subtitle="Permission-gated server-generated Excel (.xlsx) exports backed by live PostgreSQL RLS-scoped queries."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Owners Directory Report</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-emerald-900/75">
            <p>Exports all active owners with bilingual names, legal type, classification, verification status, contacts, and payout policy (zero raw PII/IBAN exposed).</p>
            <Button disabled={!canExport} onClick={() => run(exportOwnersExcelFn)} className="gap-2">
              <FileSpreadsheet className="h-4 w-4" /> Export Owners (.xlsx)
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Ownership Registry Report</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-emerald-900/75">
            <p>Exports all active legal ownership and usufruct shares across Property, Building, and Unit levels with verification statuses and effective dates.</p>
            <Button disabled={!canExport} onClick={() => run(exportOwnershipReportExcelFn)} className="gap-2">
              <FileSpreadsheet className="h-4 w-4" /> Export Ownership (.xlsx)
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
