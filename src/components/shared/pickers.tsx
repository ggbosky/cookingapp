import { useEffect, useMemo, useState } from 'react'
import { Check, Film, ImageIcon } from 'lucide-react'
import type { MediaAsset, MediaCategory, Recipe } from '@/data/schema'
import { useTable } from '@/data/store'
import { Button, EmptyState, Modal, SearchInput, Segmented } from '@/components/ui'
import { importFiles } from '@/services/media'
import { toast } from '@/stores/ui'
import { cn, matches } from '@/lib/utils'
import { AssetImage, FileDrop } from './media'
import { DemoBadge } from './badges'
import { t, tn } from '@/i18n'

export function RecipeCover({ recipe, className, rounded = true }: { recipe: Pick<Recipe, 'title' | 'coverAssetId'>; className?: string; rounded?: boolean }) {
  return <AssetImage assetId={recipe.coverAssetId} label={recipe.title} className={cn(rounded && 'rounded-[12px]', className)} alt={recipe.title} />
}

export function RecipePicker({ open, onClose, onPick, multiple, initial = [], title = t('Choose a recipe'), confirmLabel = t('Use selected') }: { open: boolean; onClose: () => void; onPick: (recipes: Recipe[]) => void; multiple?: boolean; initial?: string[]; title?: string; confirmLabel?: string }) {
  const recipes = useTable('recipes')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string[]>(initial)
  const list = useMemo(() => recipes.filter((r) => r.status !== 'archived' && matches(q, r.title, r.tags, r.ingredients.map((i) => i.name))).sort((a, b) => a.title.localeCompare(b.title)), [recipes, q])
  const toggle = (r: Recipe) => {
    if (!multiple) {
      onPick([r])
      onClose()
      return
    }
    setSel((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="lg"
      footer={
        multiple && (
          <>
            <span className="mr-auto font-meta text-[12px] text-muted">{t('{length} selected', { length: sel.length })}</span>
            <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
            <Button
              variant="primary"
              disabled={!sel.length}
              onClick={() => {
                onPick(recipes.filter((r) => sel.includes(r.id)))
                onClose()
              }}
            >
              {confirmLabel}
            </Button>
          </>
        )
      }
    >
      <SearchInput value={q} onChange={setQ} placeholder={t('Search recipes, ingredients, tags…')} autoFocus />
      {list.length === 0 ? (
        <EmptyState compact className="mt-4" title={t('No recipes found')} description={t('Create a recipe in the Recipe Library first.')} />
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {list.map((r) => {
            const on = sel.includes(r.id)
            return (
              <li key={r.id}>
                <button type="button" onClick={() => toggle(r)} className={cn('flex w-full items-center gap-3 rounded-[12px] border p-2 text-left transition-colors', on ? 'border-sage bg-sage-light/50' : 'border-line bg-white hover:border-line-strong')}>
                  <RecipeCover recipe={r} className="size-12 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-semibold">{r.title}</div>
                    <div className="flex items-center gap-1.5 font-meta text-[11.5px] text-muted">
                      {r.categories.slice(0, 2).join(' · ') || t('Uncategorised')} · {tn(r.servings, '{n} serving', '{n} servings')}{' '}{r.isDemo && <DemoBadge />}
                    </div>
                  </div>
                  {multiple && <span className={cn('flex size-5 items-center justify-center rounded-full border', on ? 'border-sage bg-sage text-white' : 'border-line-strong')}>{on && <Check className="size-3" />}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Modal>
  )
}

export function MediaPicker({ open, onClose, onPick, kind = 'image', multiple, uploadCategory = 'photo', defaults, title }: { open: boolean; onClose: () => void; onPick: (assets: MediaAsset[]) => void; kind?: 'image' | 'video' | 'any'; multiple?: boolean; uploadCategory?: MediaCategory; defaults?: { recipeId?: string; reelId?: string }; title?: string }) {
  const media = useTable('media')
  const [q, setQ] = useState('')
  const [scope, setScope] = useState<'all' | 'linked'>(defaults?.recipeId || defaults?.reelId ? 'linked' : 'all')
  const [sel, setSel] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const isLinked = (m: MediaAsset) => !!((defaults?.recipeId && m.recipeId === defaults.recipeId) || (defaults?.reelId && m.reelId === defaults.reelId))
  useEffect(() => {
    if (!open) return
    setSel([])
    setScope((defaults?.recipeId || defaults?.reelId) && media.some(isLinked) ? 'linked' : 'all')
  }, [open])
  const list = media
    .filter((m) => (kind === 'any' ? m.kind !== 'other' : m.kind === kind))
    .filter((m) => scope === 'all' || isLinked(m))
    .filter((m) => matches(q, m.name, m.tags, m.category))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const upload = async (files: File[]) => {
    setBusy(true)
    const { ok, errors } = await importFiles(files, { category: uploadCategory, ...defaults })
    setBusy(false)
    errors.forEach((e) => toast.error(t('Upload failed'), e))
    if (ok.length) {
      if (!multiple) {
        onPick([ok[0]])
        onClose()
      } else setSel((s) => [...s, ...ok.map((o) => o.id)])
    }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title ?? (kind === 'video' ? t('Choose footage') : t('Choose a photo'))}
      size="xl"
      footer={
        multiple && (
          <>
            <span className="mr-auto font-meta text-[12px] text-muted">{t('{length} selected', { length: sel.length })}</span>
            <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
            <Button variant="primary" disabled={!sel.length} onClick={() => { onPick(media.filter((m) => sel.includes(m.id))); onClose() }}>{t('Add selected')}</Button>
          </>
        )
      }
    >
      <div className="grid gap-5 md:grid-cols-[240px_1fr]">
        <FileDrop onFiles={upload} accept={kind === 'video' ? 'video/*,.mov' : kind === 'image' ? 'image/*' : 'image/*,video/*,.mov'} disabled={busy} className="h-full min-h-[160px]">
          {busy ? <div className="font-meta text-[12px] text-muted">{t('Importing…')}</div> : undefined}
        </FileDrop>
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <SearchInput value={q} onChange={setQ} className="min-w-[200px] flex-1" />
            {(defaults?.recipeId || defaults?.reelId) && <Segmented size="sm" value={scope} onChange={setScope} options={[{ value: 'linked', label: t('Linked') }, { value: 'all', label: t('All') }]} />}
          </div>
          {list.length === 0 ? (
            <EmptyState compact icon={kind === 'video' ? <Film /> : <ImageIcon />} title={t('Nothing here yet')} description={t('Upload files on the left — they stay on this device.')} />
          ) : (
            <ul className="grid max-h-[52vh] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
              {list.map((m) => {
                const on = sel.includes(m.id)
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!multiple) {
                          onPick([m])
                          onClose()
                        } else setSel((s) => (on ? s.filter((x) => x !== m.id) : [...s, m.id]))
                      }}
                      className={cn('group relative block aspect-square w-full overflow-hidden rounded-[10px] border-2 transition-all', on ? 'border-sage' : 'border-transparent hover:border-line-strong')}
                      title={m.name}
                    >
                      <AssetImage asset={m} preferThumb className="h-full w-full" />
                      {m.kind === 'video' && <Film className="absolute top-1.5 left-1.5 size-4 text-white drop-shadow" />}
                      {on && <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-sage text-white"><Check className="size-3" /></span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  )
}
