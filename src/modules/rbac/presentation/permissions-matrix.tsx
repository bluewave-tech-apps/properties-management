import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Save, Search, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'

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
  const { t, i18n } = useTranslation()
  const isAr = i18n.language.startsWith('ar')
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-900/10 bg-white p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-emerald-900/45" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter permissions by code, resource, or name…"
            className="ps-9"
          />
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => toggleBulk(allReadIds, true)}>
              {t('rbac.selectAllRead')}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => toggleBulk(allWriteIds, true)}>
              {t('rbac.selectAllWrite')}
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
              Reset
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!isDirty || saving}
              onClick={() => onSave([...selected])}
              className="gap-1.5"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? t('app.saving') : t('app.saveChanges')}
            </Button>
          </div>
        )}
      </div>

      {isDirty && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900">
          {t('app.unsavedChanges')} — {selected.size} permission(s) selected.
        </div>
      )}

      <div className="space-y-4">
        {filteredModules.map((mod) => {
          const modIds = mod.permissions.map((p) => p.id)
          const checkedCount = modIds.filter((id) => selected.has(id)).length
          const allChecked = modIds.length > 0 && checkedCount === modIds.length

          const byResource = new Map<string, MatrixPermission[]>()
          for (const p of mod.permissions) {
            byResource.set(p.resource, [...(byResource.get(p.resource) ?? []), p])
          }

          return (
            <div key={mod.id} className="overflow-hidden rounded-xl border border-emerald-900/10 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-900/10 bg-emerald-50/70 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Checkbox
                    checked={allChecked}
                    disabled={!canEdit}
                    onCheckedChange={(checked) => toggleBulk(modIds, checked === true)}
                    aria-label={`${t('rbac.selectAllModule')} ${mod.nameEn}`}
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-emerald-950">{isAr ? mod.nameAr : mod.nameEn}</h3>
                    <p className="font-mono text-[11px] text-emerald-900/55">{mod.code}</p>
                  </div>
                </div>
                <Badge variant="outline" className="bg-white text-[11px]">
                  {checkedCount} / {modIds.length}
                </Badge>
              </div>

              <div className="divide-y divide-emerald-900/10">
                {[...byResource.entries()].map(([resource, perms]) => (
                  <div key={resource} className="grid gap-3 px-4 py-3 md:grid-cols-[160px_1fr]">
                    <div className="font-mono text-xs font-semibold uppercase tracking-wide text-emerald-900/70">
                      {resource}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {perms.map((p) => (
                        <label
                          key={p.id}
                          className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs transition ${
                            selected.has(p.id)
                              ? 'border-emerald-500/40 bg-emerald-50/50'
                              : 'border-emerald-900/10 hover:bg-emerald-50/20'
                          } ${canEdit ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
                        >
                          <Checkbox
                            checked={selected.has(p.id)}
                            disabled={!canEdit}
                            onCheckedChange={() => toggleOne(p.id)}
                            className="mt-0.5"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-emerald-950">{isAr ? p.nameAr : p.nameEn}</p>
                            <p className="truncate font-mono text-[10px] text-emerald-900/55">{p.code}</p>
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
    </div>
  )
}
