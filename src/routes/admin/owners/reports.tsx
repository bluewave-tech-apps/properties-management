import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { getSiteName, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { exportOwnersExcelFn } from '@/modules/owners/interface/owners-fns'
import { exportOwnershipReportExcelFn } from '@/modules/owners/interface/financials-docs-fns'
import { downloadBase64File } from '@/modules/owners/presentation/owner-download'

export const Route = createFileRoute('/admin/owners/reports')({
  component: OwnersReportsPage,
})

function OwnersReportsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['owners', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('reports.title')} | ${siteName}`)

  const canExport = hasClientPermission(adminUser, 'owners.report.export')

  const run = async (fn: () => Promise<{ base64: string; fileName: string; mimeType: string }>) => {
    try {
      const file = await fn()
      downloadBase64File(file)
      toast.success(t('reports.downloaded', { fileName: file.fileName }))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('reports.title')} subtitle={t('reports.subtitle')} />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('reports.directoryCardTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-foreground/80">
            <p>{t('reports.directoryCardBody')}</p>
            <Button disabled={!canExport} onClick={() => run(exportOwnersExcelFn)} className="gap-2">
              <FileSpreadsheet className="h-4 w-4" /> {t('reports.exportOwners')}
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('reports.registryCardTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-foreground/80">
            <p>{t('reports.registryCardBody')}</p>
            <Button disabled={!canExport} onClick={() => run(exportOwnershipReportExcelFn)} className="gap-2">
              <FileSpreadsheet className="h-4 w-4" /> {t('reports.exportOwnership')}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
