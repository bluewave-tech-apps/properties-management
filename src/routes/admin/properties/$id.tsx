import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { hasClientPermission } from '@/components/ui/permission-gate'
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatInteger,
  formatNumber,
  formatPercent,
  getSiteName,
  pickLocalized,
  translateError,
} from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import {
  archivePmPropertyFn,
  assignPropertyOwnershipFn,
  getPmPropertyDetailFn,
  listOwnersFn,
  removePropertyOwnershipFn,
  reviewPmPropertyFn,
  setPmPropertyPublishFn,
} from '@/modules/properties/interface/pm-properties-fns'
import {
  assignAmenityFn,
  assignClassificationFn,
  listAmenitiesFn,
  listClassificationsFn,
  removeAmenityAssignmentFn,
  removeClassificationAssignmentFn,
} from '@/modules/properties/interface/pm-catalog-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/$id')({
  component: PropertyDetailPage,
})

function PropertyDetailPage() {
  const { id } = Route.useParams()
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const queryClient = useQueryClient()
  const [ownerForm, setOwnerForm] = useState({
    ownerId: '',
    ownershipPercentage: '100',
    effectiveFrom: new Date().toISOString().slice(0, 10),
  })
  const [selectedClassId, setSelectedClassId] = useState('')
  const [selectedAmenityId, setSelectedAmenityId] = useState('')

  const detailQ = useQuery({ queryKey: queryKeys.pmProperty(id), queryFn: () => getPmPropertyDetailFn({ data: { id } }) })
  const ownersQ = useQuery({
    queryKey: queryKeys.pmOwners(adminUser.activeCompanyId),
    queryFn: () => listOwnersFn(),
    enabled: hasClientPermission(adminUser, 'properties.owner.view'),
  })
  const classesQ = useQuery({
    queryKey: queryKeys.pmClassifications(adminUser.activeCompanyId),
    queryFn: () => listClassificationsFn(),
    enabled: hasClientPermission(adminUser, 'properties.classification.view'),
  })
  const amenitiesQ = useQuery({
    queryKey: queryKeys.pmAmenities(adminUser.activeCompanyId),
    queryFn: () => listAmenitiesFn(),
    enabled: hasClientPermission(adminUser, 'properties.amenity.view'),
  })

  const p = detailQ.data
  const displayName = p ? pickLocalized(p.nameEn, p.nameAr, locale) : t('title')
  useLocalizedDocumentTitle(`${displayName} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  if (detailQ.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />
  if (!p) return <div className="text-sm text-red-700">{t('detail.notFound')}</div>

  const lifecycleLabels = t('enums.lifecycleStatus', { returnObjects: true }) as Record<string, string>
  const approvalLabels = t('enums.approvalStatus', { returnObjects: true }) as Record<string, string>
  const managementLabels = t('enums.managementType', { returnObjects: true }) as Record<string, string>
  const listingLabels = t('enums.listingType', { returnObjects: true }) as Record<string, string>
  const buildingStatusLabels = t('enums.buildingStatus', { returnObjects: true }) as Record<string, string>
  const unitTypeLabels = t('enums.unitType', { returnObjects: true }) as Record<string, string>
  const availabilityLabels = t('enums.unitAvailability', { returnObjects: true }) as Record<string, string>
  const operationalLabels = t('enums.unitOperational', { returnObjects: true }) as Record<string, string>
  const agreementStatusLabels = t('enums.agreementStatus', { returnObjects: true }) as Record<string, string>
  const featureTypeLabels = t('enums.featureDataType', { returnObjects: true }) as Record<string, string>
  const verificationLabels = t('enums.verificationStatus', { returnObjects: true }) as Record<string, string>
  const mediaTypeLabels = t('enums.mediaType', { returnObjects: true }) as Record<string, string>
  const visibilityLabels = t('enums.visibility', { returnObjects: true }) as Record<string, string>
  const valuationMethodLabels = t('enums.valuationMethod', { returnObjects: true }) as Record<string, string>
  const valuationPurposeLabels = t('enums.valuationPurpose', { returnObjects: true }) as Record<string, string>

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.pmProperty(id) })

  const handleReview = async (decision: 'APPROVE' | 'REJECT') => {
    try {
      await reviewPmPropertyFn({ data: { id, decision } })
      await refresh()
      toast.success(decision === 'APPROVE' ? t('detail.approvedToast') : t('detail.rejectedToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const handlePublish = async () => {
    try {
      await setPmPropertyPublishFn({ data: { id, isPublished: !p.isPublished } })
      await refresh()
      toast.success(!p.isPublished ? t('detail.publishedToast') : t('detail.unpublishedToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const handleArchive = async () => {
    try {
      await archivePmPropertyFn({ data: { id, reason: t('detail.archiveReason') } })
      await refresh()
      toast.success(t('detail.archivedToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const secondaryName = locale === 'AR' ? p.nameEn : p.nameAr
  const areaUnit = t('units.sqm')

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${displayName} (${p.code})`}
        subtitle={`${secondaryName} · ${pickLocalized(p.propertyType.nameEn, p.propertyType.nameAr, locale)} · ${pickLocalized(p.branch.nameEn, p.branch.nameAr, locale)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Badge>{lifecycleLabels[p.lifecycleStatus] ?? p.lifecycleStatus}</Badge>
            <Badge variant="outline">{approvalLabels[p.approvalStatus] ?? p.approvalStatus}</Badge>
            {p.approvalStatus === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'properties.property.approve') && (
              <>
                <Button size="sm" onClick={() => handleReview('APPROVE')}>{t('detail.approve')}</Button>
                <Button size="sm" variant="destructive" onClick={() => handleReview('REJECT')}>{t('detail.reject')}</Button>
              </>
            )}
            {p.lifecycleStatus === 'ACTIVE' && p.approvalStatus === 'APPROVED' && hasClientPermission(adminUser, 'properties.property.publish') && (
              <Button size="sm" variant="outline" onClick={handlePublish}>
                {p.isPublished ? t('detail.unpublish') : t('detail.publish')}
              </Button>
            )}
            {p.lifecycleStatus !== 'ARCHIVED' && hasClientPermission(adminUser, 'properties.property.archive') && (
              <Button size="sm" variant="outline" onClick={handleArchive}>{t('detail.archive')}</Button>
            )}
            <Button size="sm" variant="outline" asChild>
              <Link to="/admin/properties">{t('app.back', { ns: 'common' })}</Link>
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="overview">
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="overview">{t('detail.tabs.overview')}</TabsTrigger>
          <TabsTrigger value="buildings">{t('detail.tabs.buildings', { count: formatInteger(p.buildings.length, locale) })}</TabsTrigger>
          <TabsTrigger value="units">{t('detail.tabs.units', { count: formatInteger(p.units.length, locale) })}</TabsTrigger>
          <TabsTrigger value="ownership">{t('detail.tabs.ownership', { count: formatInteger(p.ownerships.length, locale) })}</TabsTrigger>
          <TabsTrigger value="agreements">{t('detail.tabs.agreements', { count: formatInteger(p.agreementScopes.length, locale) })}</TabsTrigger>
          <TabsTrigger value="classification">{t('detail.tabs.classification')}</TabsTrigger>
          <TabsTrigger value="features">{t('detail.tabs.features', { count: formatInteger(p.featureValues.length, locale) })}</TabsTrigger>
          <TabsTrigger value="amenities">{t('detail.tabs.amenities', { count: formatInteger(p.amenityAssignments.length, locale) })}</TabsTrigger>
          <TabsTrigger value="documents">{t('detail.tabs.documents', { count: formatInteger(p.documents.length, locale) })}</TabsTrigger>
          <TabsTrigger value="media">{t('detail.tabs.media', { count: formatInteger(p.media.length, locale) })}</TabsTrigger>
          <TabsTrigger value="valuations">{t('detail.tabs.valuations', { count: formatInteger(p.valuations.length, locale) })}</TabsTrigger>
          <TabsTrigger value="history">{t('detail.tabs.history', { count: formatInteger(p.statusHistory.length, locale) })}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="pt-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">{t('detail.overview.generalDetails')}</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.managementType')}</span>
                  <p className="font-medium">{managementLabels[p.managementType] ?? p.managementType}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.landArea')}</span>
                  <p className="font-medium">{p.landAreaSqm ? `${formatNumber(p.landAreaSqm, locale)} ${areaUnit}` : '—'}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.builtUpArea')}</span>
                  <p className="font-medium">{p.builtUpAreaSqm ? `${formatNumber(p.builtUpAreaSqm, locale)} ${areaUnit}` : '—'}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.deedNo')}</span>
                  <p className="font-medium" dir="ltr">{p.deedNumber ?? '—'}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.parcelNo')}</span>
                  <p className="font-medium" dir="ltr">{p.parcelNumber ?? '—'}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.yearBuilt')}</span>
                  <p className="font-medium">{p.yearBuilt ? formatInteger(p.yearBuilt, locale) : '—'}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">{t('detail.overview.locationListing')}</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.country')}</span>
                  <p className="font-medium">{pickLocalized(p.country.nameEn, p.country.nameAr, locale)}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.city')}</span>
                  <p className="font-medium">{p.city ? pickLocalized(p.city.nameEn, p.city.nameAr, locale) : '—'}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.district')}</span>
                  <p className="font-medium">{p.district ?? '—'}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.published')}</span>
                  <p className="font-medium">{p.isPublished ? t('app.yes', { ns: 'common' }) : t('app.no', { ns: 'common' })}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.listingType')}</span>
                  <p className="font-medium">{p.listingType ? (listingLabels[p.listingType] ?? p.listingType) : '—'}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t('detail.overview.askingPrice')}</span>
                  <p className="font-medium">
                    {p.askingPrice ? formatCurrency(p.askingPrice, p.currency?.code, locale) : '—'}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="buildings" className="pt-4">
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.buildings.code')}</TableHead>
                  <TableHead>{t('detail.buildings.name')}</TableHead>
                  <TableHead>{t('detail.buildings.floors')}</TableHead>
                  <TableHead>{t('detail.buildings.units')}</TableHead>
                  <TableHead>{t('detail.buildings.status')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.buildings.length > 0 ? p.buildings.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs" dir="ltr">{b.code}</TableCell>
                    <TableCell>{pickLocalized(b.nameEn, b.nameAr, locale)}</TableCell>
                    <TableCell>{formatInteger(b._count.floors, locale)}</TableCell>
                    <TableCell>{formatInteger(b._count.units, locale)}</TableCell>
                    <TableCell><Badge variant="outline">{buildingStatusLabels[b.status] ?? b.status}</Badge></TableCell>
                  </TableRow>
                )) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-sm text-muted-foreground">
                      {t('detail.buildings.empty')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="mt-3">
            <Button size="sm" variant="outline" asChild>
              <Link to="/admin/properties/buildings">{t('detail.buildings.manage')}</Link>
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="units" className="pt-4">
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.unitsTab.code')}</TableHead>
                  <TableHead>{t('detail.unitsTab.unitNo')}</TableHead>
                  <TableHead>{t('detail.unitsTab.type')}</TableHead>
                  <TableHead>{t('detail.unitsTab.area')}</TableHead>
                  <TableHead>{t('detail.unitsTab.availability')}</TableHead>
                  <TableHead>{t('detail.unitsTab.operational')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.units.length > 0 ? p.units.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-mono text-xs" dir="ltr">{u.code}</TableCell>
                    <TableCell>{u.unitNumber}</TableCell>
                    <TableCell className="text-xs">{unitTypeLabels[u.unitType] ?? u.unitType}</TableCell>
                    <TableCell className="text-xs">{formatNumber(u.totalAreaSqm, locale)} {areaUnit}</TableCell>
                    <TableCell><Badge variant="outline">{availabilityLabels[u.availabilityStatus] ?? u.availabilityStatus}</Badge></TableCell>
                    <TableCell><Badge>{operationalLabels[u.operationalStatus] ?? u.operationalStatus}</Badge></TableCell>
                  </TableRow>
                )) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-20 text-center text-sm text-muted-foreground">
                      {t('detail.unitsTab.empty')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to="/admin/properties/units">{t('detail.unitsTab.manage')}</Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to="/admin/properties/transformations">{t('detail.unitsTab.splitMerge')}</Link>
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="ownership" className="pt-4 space-y-4">
          {hasClientPermission(adminUser, 'properties.owner.manage') && (
            <Card>
              <CardHeader><CardTitle className="text-sm">{t('detail.ownership.assignTitle')}</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap items-end gap-3">
                <div className="min-w-[200px] space-y-1">
                  <Label>{t('detail.ownership.owner')}</Label>
                  <select
                    className="h-10 w-full rounded-md border px-3 text-sm"
                    value={ownerForm.ownerId}
                    onChange={(e) => setOwnerForm({ ...ownerForm, ownerId: e.target.value })}
                  >
                    <option value="">{t('detail.ownership.selectOwner')}</option>
                    {ownersQ.data?.map((o) => (
                      <option key={o.id} value={o.id}>
                        {pickLocalized(o.nameEn, o.nameAr, locale)} ({o.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-28 space-y-1">
                  <Label>{t('detail.ownership.sharePct')}</Label>
                  <Input
                    dir="ltr"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="100"
                    value={ownerForm.ownershipPercentage}
                    onChange={(e) => setOwnerForm({ ...ownerForm, ownershipPercentage: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t('detail.ownership.effectiveFrom')}</Label>
                  <Input
                    dir="ltr"
                    type="date"
                    value={ownerForm.effectiveFrom}
                    onChange={(e) => setOwnerForm({ ...ownerForm, effectiveFrom: e.target.value })}
                  />
                </div>
                <Button
                  size="sm"
                  onClick={async () => {
                    if (!ownerForm.ownerId) return
                    try {
                      await assignPropertyOwnershipFn({
                        data: {
                          propertyId: id,
                          ownerId: ownerForm.ownerId,
                          ownershipPercentage: Number(ownerForm.ownershipPercentage),
                          effectiveFrom: ownerForm.effectiveFrom,
                        },
                      })
                      await refresh()
                      toast.success(t('detail.ownership.assignedToast'))
                    } catch (err) {
                      toast.error(translateError(err, t))
                    }
                  }}
                >
                  {t('detail.ownership.addShare')}
                </Button>
              </CardContent>
            </Card>
          )}
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.ownership.owner')}</TableHead>
                  <TableHead>{t('detail.ownership.sharePct')}</TableHead>
                  <TableHead>{t('detail.ownership.effectiveFrom')}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.ownerships.length > 0 ? p.ownerships.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">
                      {pickLocalized(o.owner.nameEn, o.owner.nameAr, locale)} (<span dir="ltr">{o.owner.code}</span>)
                    </TableCell>
                    <TableCell>{formatPercent(o.ownershipPercentage, locale)}</TableCell>
                    <TableCell className="text-xs">{formatDate(o.effectiveFrom, locale)}</TableCell>
                    <TableCell>
                      {hasClientPermission(adminUser, 'properties.owner.manage') && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            try {
                              await removePropertyOwnershipFn({ data: { id: o.id } })
                              await refresh()
                            } catch (err) {
                              toast.error(translateError(err, t))
                            }
                          }}
                        >
                          {t('detail.ownership.end')}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                )) : (
                  <TableRow>
                    <TableCell colSpan={4} className="h-20 text-center text-sm text-muted-foreground">
                      {t('detail.ownership.empty')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="agreements" className="pt-4">
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.agreements.number')}</TableHead>
                  <TableHead>{t('detail.agreements.title')}</TableHead>
                  <TableHead>{t('detail.agreements.status')}</TableHead>
                  <TableHead>{t('detail.agreements.exclusive')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.agreementScopes.length > 0 ? p.agreementScopes.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs" dir="ltr">{s.agreement.agreementNumber}</TableCell>
                    <TableCell>{pickLocalized(s.agreement.titleEn, s.agreement.titleAr, locale)}</TableCell>
                    <TableCell><Badge variant="outline">{agreementStatusLabels[s.agreement.status] ?? s.agreement.status}</Badge></TableCell>
                    <TableCell>{s.agreement.isExclusive ? t('app.yes', { ns: 'common' }) : t('app.no', { ns: 'common' })}</TableCell>
                  </TableRow>
                )) : (
                  <TableRow>
                    <TableCell colSpan={4} className="h-20 text-center text-sm text-muted-foreground">
                      {t('detail.agreements.empty')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="classification" className="pt-4 space-y-4">
          {hasClientPermission(adminUser, 'properties.classification.manage') && (
            <div className="flex flex-wrap gap-2">
              <select
                className="h-10 rounded-md border px-3 text-sm"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
              >
                <option value="">{t('detail.classification.assignPlaceholder')}</option>
                {classesQ.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {pickLocalized(c.nameEn, c.nameAr, locale)} ({c.code})
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                onClick={async () => {
                  if (!selectedClassId) return
                  try {
                    await assignClassificationFn({ data: { propertyId: id, classificationId: selectedClassId } })
                    setSelectedClassId('')
                    await refresh()
                    toast.success(t('detail.classification.assignedToast'))
                  } catch (err) {
                    toast.error(translateError(err, t))
                  }
                }}
              >
                {t('detail.classification.assign')}
              </Button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {p.classificationAssignments.map((ca) => (
              <Badge key={ca.id} variant="outline" className="gap-2 py-1">
                {pickLocalized(ca.classification.nameEn, ca.classification.nameAr, locale)}
                {hasClientPermission(adminUser, 'properties.classification.manage') && (
                  <button
                    type="button"
                    className="text-red-600"
                    onClick={async () => {
                      try {
                        await removeClassificationAssignmentFn({ data: { id: ca.id } })
                        await refresh()
                      } catch (err) {
                        toast.error(translateError(err, t))
                      }
                    }}
                  >
                    ×
                  </button>
                )}
              </Badge>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="features" className="pt-4">
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.features.feature')}</TableHead>
                  <TableHead>{t('detail.features.type')}</TableHead>
                  <TableHead>{t('detail.features.value')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.featureValues.length > 0 ? p.featureValues.map((fv) => (
                  <TableRow key={fv.id}>
                    <TableCell>{pickLocalized(fv.featureDefinition.nameEn, fv.featureDefinition.nameAr, locale)}</TableCell>
                    <TableCell className="text-xs">{featureTypeLabels[fv.featureDefinition.dataType] ?? fv.featureDefinition.dataType}</TableCell>
                    <TableCell className="text-xs font-medium">
                      {fv.valueText
                        ?? (fv.valueNumber !== null ? formatNumber(fv.valueNumber, locale) : null)
                        ?? (fv.valueBoolean !== null ? (fv.valueBoolean ? t('app.yes', { ns: 'common' }) : t('app.no', { ns: 'common' })) : null)
                        ?? (fv.valueDate ? formatDate(fv.valueDate, locale) : '—')}
                    </TableCell>
                  </TableRow>
                )) : (
                  <TableRow>
                    <TableCell colSpan={3} className="h-20 text-center text-sm text-muted-foreground">
                      {t('detail.features.empty')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="amenities" className="pt-4 space-y-4">
          {hasClientPermission(adminUser, 'properties.amenity.manage') && (
            <div className="flex flex-wrap gap-2">
              <select
                className="h-10 rounded-md border px-3 text-sm"
                value={selectedAmenityId}
                onChange={(e) => setSelectedAmenityId(e.target.value)}
              >
                <option value="">{t('detail.amenities.assignPlaceholder')}</option>
                {amenitiesQ.data?.definitions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {pickLocalized(a.nameEn, a.nameAr, locale)} ({pickLocalized(a.category.nameEn, a.category.nameAr, locale)})
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                onClick={async () => {
                  if (!selectedAmenityId) return
                  try {
                    await assignAmenityFn({ data: { amenityId: selectedAmenityId, targetType: 'PROPERTY', targetId: id } })
                    setSelectedAmenityId('')
                    await refresh()
                    toast.success(t('detail.amenities.assignedToast'))
                  } catch (err) {
                    toast.error(translateError(err, t))
                  }
                }}
              >
                {t('detail.amenities.assign')}
              </Button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {p.amenityAssignments.map((aa) => (
              <Badge key={aa.id} variant="outline" className="gap-2 py-1">
                {pickLocalized(aa.amenity.nameEn, aa.amenity.nameAr, locale)}
                {hasClientPermission(adminUser, 'properties.amenity.manage') && (
                  <button
                    type="button"
                    className="text-red-600"
                    onClick={async () => {
                      try {
                        await removeAmenityAssignmentFn({ data: { id: aa.id } })
                        await refresh()
                      } catch (err) {
                        toast.error(translateError(err, t))
                      }
                    }}
                  >
                    ×
                  </button>
                )}
              </Badge>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="documents" className="pt-4">
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.documents.title')}</TableHead>
                  <TableHead>{t('detail.documents.type')}</TableHead>
                  <TableHead>{t('detail.documents.expiry')}</TableHead>
                  <TableHead>{t('detail.documents.verification')}</TableHead>
                  <TableHead>{t('detail.documents.approval')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.documents.length > 0 ? p.documents.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium">{pickLocalized(doc.titleEn, doc.titleAr, locale)}</TableCell>
                    <TableCell className="text-xs">{pickLocalized(doc.documentType.nameEn, doc.documentType.nameAr, locale)}</TableCell>
                    <TableCell className="text-xs">{doc.expiryDate ? formatDate(doc.expiryDate, locale) : '—'}</TableCell>
                    <TableCell><Badge variant="outline">{verificationLabels[doc.verificationStatus] ?? doc.verificationStatus}</Badge></TableCell>
                    <TableCell><Badge variant="outline">{approvalLabels[doc.approvalStatus] ?? doc.approvalStatus}</Badge></TableCell>
                  </TableRow>
                )) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-sm text-muted-foreground">
                      {t('detail.documents.empty')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="mt-3">
            <Button size="sm" variant="outline" asChild>
              <Link to="/admin/properties/documents">{t('detail.documents.openCenter')}</Link>
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="media" className="pt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {p.media.length > 0 ? p.media.map((m) => (
              <Card key={m.id}>
                <CardContent className="space-y-2 pt-4 text-xs">
                  <div className="flex justify-between">
                    <Badge variant="outline">{mediaTypeLabels[m.mediaType] ?? m.mediaType}</Badge>
                    {m.isPrimary && <Badge>{t('detail.media.primary')}</Badge>}
                  </div>
                  <p className="font-medium">{pickLocalized(m.titleEn, m.titleAr, locale) || m.id}</p>
                  <p className="text-muted-foreground">
                    {visibilityLabels[m.visibility] ?? m.visibility}
                    {' · '}
                    {approvalLabels[m.approvalStatus] ?? m.approvalStatus}
                    {' · '}
                    {m.isPublished ? t('detail.media.published') : t('detail.media.draft')}
                  </p>
                </CardContent>
              </Card>
            )) : <p className="text-sm text-muted-foreground">{t('detail.media.empty')}</p>}
          </div>
        </TabsContent>

        <TabsContent value="valuations" className="pt-4">
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.valuations.date')}</TableHead>
                  <TableHead>{t('detail.valuations.amount')}</TableHead>
                  <TableHead>{t('detail.valuations.method')}</TableHead>
                  <TableHead>{t('detail.valuations.purpose')}</TableHead>
                  <TableHead>{t('detail.valuations.status')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.valuations.length > 0 ? p.valuations.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="text-xs">{formatDate(v.valuationDate, locale)}</TableCell>
                    <TableCell className="font-medium">{formatCurrency(v.valuationAmount, v.currency.code, locale)}</TableCell>
                    <TableCell className="text-xs">{valuationMethodLabels[v.method] ?? v.method}</TableCell>
                    <TableCell className="text-xs">{valuationPurposeLabels[v.purpose] ?? v.purpose}</TableCell>
                    <TableCell><Badge variant="outline">{approvalLabels[v.approvalStatus] ?? v.approvalStatus}</Badge></TableCell>
                  </TableRow>
                )) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-sm text-muted-foreground">
                      {t('detail.valuations.empty')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="history" className="pt-4">
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.history.when')}</TableHead>
                  <TableHead>{t('detail.history.lifecycle')}</TableHead>
                  <TableHead>{t('detail.history.approval')}</TableHead>
                  <TableHead>{t('detail.history.by')}</TableHead>
                  <TableHead>{t('detail.history.reason')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.statusHistory.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="text-xs">{formatDateTime(h.changedAt, locale)}</TableCell>
                    <TableCell className="text-xs">
                      {h.previousLifecycleStatus ? (lifecycleLabels[h.previousLifecycleStatus] ?? h.previousLifecycleStatus) : '—'}
                      {' '}<span className="inline-block rtl:rotate-180">→</span>{' '}
                      {lifecycleLabels[h.newLifecycleStatus] ?? h.newLifecycleStatus}
                    </TableCell>
                    <TableCell className="text-xs">
                      {h.previousApprovalStatus ? (approvalLabels[h.previousApprovalStatus] ?? h.previousApprovalStatus) : '—'}
                      {' '}<span className="inline-block rtl:rotate-180">→</span>{' '}
                      {h.newApprovalStatus ? (approvalLabels[h.newApprovalStatus] ?? h.newApprovalStatus) : '—'}
                    </TableCell>
                    <TableCell className="text-xs">{h.changedBy?.displayName ?? t('enums.systemActor')}</TableCell>
                    <TableCell className="text-xs">{h.reason ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
