import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDate, formatInteger, getSiteName } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { listCustomersFn } from '@/modules/customers/interface/server-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/customers')({ component: AdminCustomersPage })

function AdminCustomersPage() {
  const { t } = useTranslation(['admin', 'common'])
  const { customerPage, customerSearch, setCustomerPage, setCustomerSearch, locale } =
    useAdminUiStore()
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('customers.title')} — ${siteName}`)

  const result = useQuery({
    queryKey: queryKeys.customers({ q: customerSearch }, { page: customerPage, pageSize: 12 }),
    queryFn: () =>
      listCustomersFn({ data: { q: customerSearch, page: customerPage, pageSize: 12 } }),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{t('customers.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('customers.count', { count: result.data?.total ?? 0 })}
        </p>
      </div>
      <Input
        placeholder={t('customers.searchPlaceholder')}
        value={customerSearch}
        onChange={(e) => setCustomerSearch(e.target.value)}
        className="max-w-sm"
        aria-label={t('customers.searchPlaceholder')}
      />
      <div className="rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('customers.fields.name')}</TableHead>
              <TableHead>{t('customers.fields.email')}</TableHead>
              <TableHead>{t('customers.fields.phone')}</TableHead>
              <TableHead>{t('customers.fields.type')}</TableHead>
              <TableHead>{t('customers.fields.city')}</TableHead>
              <TableHead>{t('customers.fields.joined')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.data?.items.length ? (
              result.data.items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell dir="ltr">{c.email}</TableCell>
                  <TableCell dir="ltr">{c.phone ?? '—'}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {t(`customers.types.${c.type}` as never, { defaultValue: c.type })}
                    </Badge>
                  </TableCell>
                  <TableCell>{c.city ?? '—'}</TableCell>
                  <TableCell>{formatDate(c.createdAt, locale)}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                  {t('customers.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-center gap-3">
        <Button
          variant="outline"
          disabled={customerPage <= 1}
          onClick={() => setCustomerPage(customerPage - 1)}
        >
          {t('app.previous', { ns: 'common' })}
        </Button>
        <span className="text-sm text-muted-foreground">
          {t('app.page', {
            ns: 'common',
            page: formatInteger(customerPage, locale),
            total: formatInteger(result.data?.totalPages ?? 1, locale),
          })}
        </span>
        <Button
          variant="outline"
          disabled={customerPage >= (result.data?.totalPages ?? 1)}
          onClick={() => setCustomerPage(customerPage + 1)}
        >
          {t('app.next', { ns: 'common' })}
        </Button>
      </div>
    </div>
  )
}
