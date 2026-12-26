import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Save, Search, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { formatInteger, pickLocalized } from '@/core/i18n/format'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export interface MatrixPermission {
  readonly id: string
  readonly resource: string
  readonly action: string
  readonly code: string
  readonly nameEn: string
  readonly nameAr: string
  readonly accessKind: string
  readonly isSystem: boolean
}

export interface MatrixModule {
  readonly id: string
  readonly code: string
  readonly nameEn: string
  readonly nameAr: string
  readonly permissions: readonly MatrixPermission[]
}

export function PermissionsMatrix({
  modules,
  initialSelectedIds,
  canEdit,
  saving,
  onSave,
}: {
  modules: readonly MatrixModule[]
  initialSelectedIds: readonly string[]
  canEdit: boolean
  saving?: boolean
  onSave: (permissionIds: string[]) => Promise<void> | void
}) {
  const { t } = useTranslation(['rbac', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initialSelectedIds))
  const [search, setSearch] = useState('')

  const initialSet = useMemo(() => new Set(initialSelectedIds), [initialSelectedIds])
  const isDirty = useMemo(() => {
    if (selected.size !== initialSet.size) return true
    for (const id of selected) if (!initialSet.has(id)) return true
    return false
  }, [selected, initialSet])

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return modules
    return modules
      .map((m) => ({
        ...m,
        permissions: m.permissions.filter(
          (p) =>
            p.code.toLowerCase().includes(q) ||
            p.nameEn.toLowerCase().includes(q) ||
            p.nameAr.includes(q) ||
            p.resource.toLowerCase().includes(q),
        ),
      }))
      .filter((m) => m.permissions.length > 0)
  }, [modules, search])

  const toggleOne = (id: string) => {
    if (!canEdit) return
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleBulk = (ids: readonly string[], select: boolean) => {
    if (!canEdit) return
    setSelected((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (select) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  const allReadIds = modules.flatMap((m) => m.permissions.filter((p) => p.accessKind === 'READ').map((p) => p.id))
  const allWriteIds = modules.flatMap((m) => m.permissions.filter((p) => p.accessKind === 'WRITE').map((p) => p.id))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-ink-subtle" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('filterPermissions')}
            className="ps-9"
          />
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => toggleBulk(allReadIds, true)}>
              {t('selectAllRead')}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => toggleBulk(allWriteIds, true)}>
              {t('selectAllWrite')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!isDirty || saving}
              onClick={() => setSelected(new Set(initialSelectedIds))}
              className="gap-1"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('app.reset', { ns: 'common' })}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!isDirty || saving}
              onClick={() => onSave([...selected])}
              className="gap-1.5"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? t('app.saving', { ns: 'common' }) : t('app.saveChanges', { ns: 'common' })}
            </Button>
          </div>
        )}
      </div>

      {isDirty && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900">
          {t('app.unsavedChanges', { ns: 'common' })} — {t('matrixUi.unsavedCount', { selectedCount: formatInteger(selected.size, locale) })}
        </div>
      )}

      {filteredModules.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface px-4 py-8 text-center text-sm text-muted-foreground">
          {t('matrixUi.noMatches')}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredModules.map((mod) => {
            const modIds = mod.permissions.map((p) => p.id)
            const checkedCount = modIds.filter((id) => selected.has(id)).length
            const allChecked = modIds.length > 0 && checkedCount === modIds.length
            const modName = pickLocalized(mod.nameEn, mod.nameAr, locale)

            const byResource = new Map<string, MatrixPermission[]>()
            for (const p of mod.permissions) {
              byResource.set(p.resource, [...(byResource.get(p.resource) ?? []), p])
            }

            return (
              <div key={mod.id} className="overflow-hidden rounded-xl border border-border bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle/70 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Checkbox
                      checked={allChecked}
                      disabled={!canEdit}
                      onCheckedChange={(checked) => toggleBulk(modIds, checked === true)}
                      aria-label={t('matrixUi.selectAllModuleAria', { name: modName })}
                    />
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">{modName}</h3>
                      <p dir="ltr" className="font-mono text-[11px] text-muted-foreground">{mod.code}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-surface text-[11px]">
                    {formatInteger(checkedCount, locale)} / {formatInteger(modIds.length, locale)}
                  </Badge>
                </div>

                <div className="divide-y divide-border">
                  {[...byResource.entries()].map(([resource, perms]) => (
                    <div key={resource} className="grid gap-3 px-4 py-3 md:grid-cols-[160px_1fr]">
                      <div dir="ltr" className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {resource}
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {perms.map((p) => (
                          <label
                            key={p.id}
                            className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs transition ${
                              selected.has(p.id)
                                ? 'border-cobalt/45 bg-surface-subtle/50'
                                : 'border-border hover:bg-surface-hover/50'
                            } ${canEdit ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
                          >
                            <Checkbox
                              checked={selected.has(p.id)}
                              disabled={!canEdit}
                              onCheckedChange={() => toggleOne(p.id)}
                              className="mt-0.5"
                            />
                            <div className="min-w-0">
                              <p className="font-medium text-foreground">{pickLocalized(p.nameEn, p.nameAr, locale)}</p>
                              <p dir="ltr" className="truncate font-mono text-[10px] text-muted-foreground">{p.code}</p>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
