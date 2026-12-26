import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/ui/page-header'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatInteger, getSiteName, pickLocalized } from '@/core/i18n/format'
import { toHtmlLang } from '@/core/i18n/types'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listPermissionCatalogFn } from '@/modules/rbac/interface/server-fns'

export const Route = createFileRoute('/admin/rbac/permissions')({
  component: PermissionsCatalogPage,
})

function PermissionsCatalogPage() {
  const { t } = useTranslation(['rbac', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const isAr = toHtmlLang(locale) === 'ar'
  const query = useQuery({ queryKey: queryKeys.permissions(), queryFn: () => listPermissionCatalogFn() })

  useLocalizedDocumentTitle(`${t('catalog.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const accessKindLabel = (kind: string) => {
    switch (kind) {
      case 'READ': return t('accessKind.READ')
      case 'WRITE': return t('accessKind.WRITE')
      case 'DELETE': return t('accessKind.DELETE')
      case 'APPROVE': return t('accessKind.APPROVE')
      case 'EXPORT': return t('accessKind.EXPORT')
      case 'ADMIN': return t('accessKind.ADMIN')
      case 'MANAGE': return t('accessKind.MANAGE')
      default: return kind
    }
  }

  if (query.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />

  return (
    <div className="space-y-6">
      <PageHeader title={t('catalog.title')} subtitle={t('catalog.subtitle')} />
      <div className="space-y-4">
        {query.data?.map((mod) => {
          const secondaryName = isAr ? mod.nameEn : mod.nameAr
          return (
            <Card key={mod.id}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-base">
                  <span>
                    {pickLocalized(mod.nameEn, mod.nameAr, locale)}{' '}
                    {secondaryName && (
                      <span dir={isAr ? 'ltr' : 'rtl'} className="text-xs font-normal text-muted-foreground">
                        ({secondaryName})
                      </span>
                    )}
                  </span>
                  <Badge variant="outline">{formatInteger(mod.permissions.length, locale)}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {mod.permissions.map((p) => (
                  <div key={p.id} className="rounded-lg border border-border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {pickLocalized(p.nameEn, p.nameAr, locale)}
                      </span>
                      <Badge variant="outline" className="text-[10px]">{accessKindLabel(p.accessKind)}</Badge>
                    </div>
                    <p dir="ltr" className="mt-1 font-mono text-[11px] text-cobalt">{p.code}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
