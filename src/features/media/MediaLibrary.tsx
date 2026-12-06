import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Check, Download, Film, Heart, Image as ImageIcon, LayoutGrid, List, Music, Trash2, Upload, X, FolderInput } from 'lucide-react'
import { Badge, Button, Card, ChipInput, Drawer, EmptyState, Field, Input, Modal, PageContainer, PageHeader, SearchInput, Segmented, Select, Textarea } from '@/components/ui'
import { AssetImage, FileDrop, useAssetUrl } from '@/components/shared/media'
import { DemoBadge } from '@/components/shared/badges'
import { repo, useTable } from '@/data/store'
import { MEDIA_CATEGORIES, FOOTAGE_CATEGORIES, type MediaAsset } from '@/data/schema'
import { ACCEPTED_MEDIA, deleteAsset, getAssetBlob, importFiles } from '@/services/media'
import { bytes, cn, downloadBlob, duration, labelize, matches, sum, uniq } from '@/lib/utils'
import { fmtDate } from '@/lib/dates'
import { attempt, confirmDialog, toast } from '@/stores/ui'
import { t, tn, tr } from '@/i18n'

export default function MediaLibrary() {
  const [params, setParams] = useSearchParams()
  const media = useTable('media')
  const recipes = useTable('recipes')
  const reels = useTable('reels')
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('all')
  const [cat, setCat] = useState('all')
  const [status, setStatus] = useState('all')
  const [coll, setColl] = useState('all')
  const [fav, setFav] = useState(false)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<MediaAsset | null>(null)
  const [progress, setProgress] = useState<string | null>(null)
  const [moveTo, setMoveTo] = useState<string | null>(null)

  useEffect(() => {
    const id = params.get('asset')
    if (id) { const a = media.find((m) => m.id === id); if (a) { setOpen(a); setParams({}, { replace: true }) } }
  }, [params, media])
  useEffect(() => { if (open) { const fresh = media.find((m) => m.id === open.id); if (fresh && fresh !== open) setOpen(fresh); if (!fresh) setOpen(null) } }, [media])

  const collections = uniq(media.map((m) => m.collection).filter(Boolean) as string[]).sort()
  const list = useMemo(() => {
    let l = media.filter((m) => matches(q, m.name, m.tags, m.notes, m.collection, m.category))
    if (kind !== 'all') l = l.filter((m) => m.kind === kind)
    if (cat !== 'all') l = l.filter((m) => m.category === cat)
    if (status !== 'all') l = l.filter((m) => m.status === status)
    if (coll !== 'all') l = l.filter((m) => m.collection === coll)
    if (fav) l = l.filter((m) => m.favorite)
    return [...l].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [media, q, kind, cat, status, coll, fav])

  const upload = async (files: File[]) => {
    setProgress(`0/${files.length}`)
    const { ok, errors } = await importFiles(files, { category: 'raw' }, (d, tt) => setProgress(`${d}/${tt}`))
    setProgress(null)
    errors.forEach((e) => toast.error(t('Import failed'), e))
    if (ok.length) toast.success(tn(ok.length, '{n} file imported', '{n} files imported'), t('Stored locally in this browser.'))
  }
  const removeMany = async (ids: string[]) => {
    const assets = media.filter((m) => ids.includes(m.id))
    const linked = assets.filter((a) => a.recipeId || a.reelId).length
    if (!(await confirmDialog({ title: tn(ids.length, 'Delete {n} file?', 'Delete {n} files?'), description: (linked ? tn(linked, 'The files are removed from this device and unlinked from {n} recipe/reel reference.', 'The files are removed from this device and unlinked from {n} recipe/reel references.') : t('The files are removed from this device.')) + ' ' + t('This cannot be undone.'), confirmLabel: t('Delete'), tone: 'danger' }))) return
    for (const a of assets) await deleteAsset(a)
    setSel(new Set())
    setOpen(null)
    toast.success(t('Deleted'))
  }
  const download = async (a: MediaAsset) => {
    const b = await getAssetBlob(a)
    if (!b) return toast.error(t('File is missing on this device'))
    downloadBlob(b, a.name)
  }
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const total = sum(media.map((m) => m.size))

  return (
    <PageContainer wide>
      <PageHeader eyebrow={t('Organize')} title={t('Media Library')} description={tn(media.length, '{n} file · {size} stored in this browser. Large videos stay out of the database and are kept as separate files.', '{n} files · {size} stored in this browser. Large videos stay out of the database and are kept as separate files.', { size: bytes(total) })} actions={<Link to="/settings?tab=data"><Button variant="ghost">{t('Storage')}</Button></Link>} />
      <FileDrop accept={ACCEPTED_MEDIA} onFiles={upload} disabled={!!progress} className="mb-6">
        <div className="flex items-center justify-center gap-3 py-5 text-[13px]"><Upload className="size-4 text-muted" />{progress ? t('Importing {progress}…', { progress: progress }) : <span>{tr('Drop photos, videos or audio — or {browse}', { browse: <b>{t('browse')}</b> })}</span>}</div>
      </FileDrop>
      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <SearchInput value={q} onChange={setQ} placeholder={t('Search name, tag, note…')} className="w-full md:w-[260px]" />
        <Segmented size="sm" value={kind} onChange={setKind} options={[{ value: 'all', label: t('All') }, { value: 'image', label: <ImageIcon className="size-4" /> }, { value: 'video', label: <Film className="size-4" /> }, { value: 'audio', label: <Music className="size-4" /> }]} />
        <Select className="w-[140px]" value={cat} onChange={(e) => setCat(e.target.value)} options={[{ value: 'all', label: t('All categories') }, ...MEDIA_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))]} />
        <Select className="w-[130px]" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: 'all', label: t('Any status') }, ...['new', 'reviewed', 'selected', 'unusable', 'used'].map((s) => ({ value: s, label: labelize(s) }))]} />
        {collections.length > 0 && <Select className="w-[150px]" value={coll} onChange={(e) => setColl(e.target.value)} options={[{ value: 'all', label: t('All collections') }, ...collections]} />}
        <button onClick={() => setFav((f) => !f)} className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border px-3 font-meta text-[12.5px] font-semibold', fav ? 'border-clay bg-clay-light text-clay' : 'border-line bg-white text-muted')}><Heart className={cn('size-3.5', fav && 'fill-current')} />{t('Favourites')}</button>
        <div className="ml-auto"><Segmented size="sm" value={view} onChange={setView} options={[{ value: 'grid', label: <LayoutGrid className="size-4" /> }, { value: 'list', label: <List className="size-4" /> }]} /></div>
      </div>
      {sel.size > 0 && (
        <div className="sticky top-3 z-20 mb-4 flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-paper shadow-[var(--shadow-pop)]">
          <span className="font-meta text-[12.5px] font-semibold">{t('{size} selected', { size: sel.size })}</span>
          <Button size="xs" variant="ghost" className="!text-paper" icon={<FolderInput />} onClick={() => setMoveTo('')}>{t('Add to collection')}</Button>
          <Button size="xs" variant="ghost" className="!text-paper" icon={<Trash2 />} onClick={() => removeMany([...sel])}>{t('Delete')}</Button>
          <button className="ml-auto" onClick={() => setSel(new Set())} aria-label={t('Clear selection')}><X className="size-4" /></button>
        </div>
      )}
      {media.length === 0 ? (
        <EmptyState icon={<ImageIcon />} title={t('No media yet')} description={t('Import footage, photos, covers and brand assets. Everything stays on this device.')} />
      ) : list.length === 0 ? <EmptyState compact title={t('No files match')} /> : view === 'grid' ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          {list.map((m) => (
            <div key={m.id} className="group relative">
              <button onClick={() => setOpen(m)} className={cn('block w-full overflow-hidden rounded-[12px] border-2', sel.has(m.id) ? 'border-ink' : 'border-transparent')}>
                <AssetImage asset={m} preferThumb className="aspect-square" />
              </button>
              <button onClick={() => toggle(m.id)} className={cn('absolute top-2 left-2 flex size-5 items-center justify-center rounded-md border-2 border-white bg-black/20 transition-opacity', sel.has(m.id) ? 'bg-ink opacity-100' : 'opacity-0 group-hover:opacity-100')} aria-label={t('Select')}>{sel.has(m.id) && <Check className="size-3 text-white" />}</button>
              <div className="absolute top-2 right-2 flex gap-1">{m.kind === 'video' && <span className="rounded bg-black/60 px-1.5 font-meta text-[10px] text-white">{duration(m.durationSec)}</span>}{m.favorite && <Heart className="size-4 fill-clay text-clay" />}</div>
              <div className="mt-1.5 flex items-center gap-1"><span className="min-w-0 flex-1 truncate text-[12px]">{m.name}</span>{m.isDemo && <DemoBadge />}</div>
              <div className="font-meta text-[10.5px] text-muted">{labelize(m.category)} · {bytes(m.size)}</div>
            </div>
          ))}
        </div>
      ) : (
        <Card padded={false}>
          <table className="w-full text-[13px]">
            <thead className="border-b border-line font-meta text-[11px] tracking-wide text-muted uppercase"><tr><th className="w-8 p-3" /><th className="p-3 text-left">{t('Name')}</th><th className="p-3 text-left">{t('Category')}</th><th className="p-3 text-left">{t('Linked')}</th><th className="p-3 text-right">{t('Size')}</th><th className="p-3 text-right">{t('Added')}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {list.map((m) => (
                <tr key={m.id} className="hover:bg-paper/60">
                  <td className="p-3"><input type="checkbox" checked={sel.has(m.id)} onChange={() => toggle(m.id)} aria-label={t('Select')} /></td>
                  <td className="cursor-pointer p-3" onClick={() => setOpen(m)}><div className="flex items-center gap-2.5"><AssetImage asset={m} preferThumb className="size-9 shrink-0 rounded" /><span className="truncate">{m.name}</span>{m.isDemo && <DemoBadge />}</div></td>
                  <td className="p-3 text-muted">{labelize(m.category)}</td>
                  <td className="p-3 text-muted">{[recipes.find((r) => r.id === m.recipeId)?.title, reels.find((r) => r.id === m.reelId)?.title].filter(Boolean).join(' · ') || '—'}</td>
                  <td className="num p-3 text-right">{bytes(m.size)}</td>
                  <td className="p-3 text-right text-muted">{fmtDate(m.createdAt, 'd MMM')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.name} width={520} eyebrow={open ? `${labelize(open.kind)} · ${bytes(open.size)}` : ''}
        footer={open && <div className="flex w-full justify-between"><Button variant="ghost" icon={<Trash2 />} onClick={() => removeMany([open.id])}>{t('Delete')}</Button><Button icon={<Download />} onClick={() => attempt(() => download(open))}>{t('Download')}</Button></div>}>
        {open && <AssetDetail a={open} recipes={recipes} reels={reels} />}
      </Drawer>
      <Modal open={moveTo !== null} onClose={() => setMoveTo(null)} title={t('Add to collection')} size="sm" footer={<><Button variant="ghost" onClick={() => setMoveTo(null)}>{t('Cancel')}</Button><Button variant="primary" onClick={async () => { if (!moveTo?.trim()) return; for (const id of sel) await repo.update('media', id, { collection: moveTo.trim() }); toast.success(t('Collection updated')); setMoveTo(null); setSel(new Set()) }}>{t('Save')}</Button></>}>
        <Field label={t('Collection name')}><Input list="media-colls" autoFocus value={moveTo ?? ''} onChange={(e) => setMoveTo(e.target.value)} /></Field>
        <datalist id="media-colls">{collections.map((c) => <option key={c} value={c} />)}</datalist>
      </Modal>
    </PageContainer>
  )
}

function AssetDetail({ a, recipes, reels }: { a: MediaAsset; recipes: Array<{ id: string; title: string }>; reels: Array<{ id: string; title: string }> }) {
  const url = useAssetUrl(a)
  const upd = (p: Partial<MediaAsset>) => repo.update('media', a.id, p)
  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-xl bg-ink">
        {a.kind === 'video' ? (url ? <video src={url} controls playsInline className="max-h-[420px] w-full" /> : <div className="p-8 text-center text-[12px] text-white/60">{t('Loading…')}</div>)
          : a.kind === 'audio' ? (url ? <audio src={url} controls className="w-full" /> : null)
          : <AssetImage asset={a} className="[&_img]:h-auto" />}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {a.isDemo && <DemoBadge />}
        {a.width && <Badge tone="outline">{a.width}×{a.height}</Badge>}
        {a.durationSec ? <Badge tone="outline">{duration(a.durationSec)}</Badge> : null}
        <Badge tone="outline">{a.mime}</Badge>
        <Badge tone="outline">{a.storage.type === 'url' ? t('bundled') : a.storage.type === 'opfs' ? t('file storage') : t('browser DB')}</Badge>
      </div>
      {a.attribution && <p className="text-[11.5px] text-muted">{t('Credit: {attribution}', { attribution: a.attribution })}</p>}
      <Field label={t('Name')}><Input defaultValue={a.name} key={a.id + 'n'} onBlur={(e) => e.target.value.trim() && e.target.value !== a.name && upd({ name: e.target.value.trim() })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('Category')}><Select value={a.category} onChange={(e) => upd({ category: e.target.value as MediaAsset['category'] })} options={MEDIA_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))} /></Field>
        <Field label={t('Status')}><Select value={a.status} onChange={(e) => upd({ status: e.target.value as MediaAsset['status'] })} options={['new', 'reviewed', 'selected', 'unusable', 'used'].map((s) => ({ value: s, label: labelize(s) }))} /></Field>
        {a.kind === 'video' && <Field label={t('Footage type')}><Select value={a.footageCategory ?? ''} onChange={(e) => upd({ footageCategory: (e.target.value || undefined) as MediaAsset['footageCategory'] })} options={[{ value: '', label: '—' }, ...FOOTAGE_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))]} /></Field>}
        <Field label={t('Collection')}><Input defaultValue={a.collection ?? ''} key={a.id + 'c'} onBlur={(e) => upd({ collection: e.target.value.trim() || undefined })} /></Field>
      </div>
      <Field label={t('Tags')}><ChipInput value={a.tags} onChange={(tags) => upd({ tags })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('Recipe')}><Select value={a.recipeId ?? ''} onChange={(e) => upd({ recipeId: e.target.value || undefined })} options={[{ value: '', label: t('None') }, ...recipes.map((r) => ({ value: r.id, label: r.title }))]} /></Field>
        <Field label={t('Reel')}><Select value={a.reelId ?? ''} onChange={(e) => upd({ reelId: e.target.value || undefined, shotId: undefined })} options={[{ value: '', label: t('None') }, ...reels.map((r) => ({ value: r.id, label: r.title }))]} /></Field>
      </div>
      <Field label={t('Notes')}><Textarea rows={3} defaultValue={a.notes} key={a.id + 'o'} onBlur={(e) => upd({ notes: e.target.value })} /></Field>
      <button onClick={() => upd({ favorite: !a.favorite })} className={cn('inline-flex items-center gap-1.5 font-meta text-[12.5px] font-semibold', a.favorite ? 'text-clay' : 'text-muted')}><Heart className={cn('size-4', a.favorite && 'fill-current')} />{a.favorite ? t('Favourite') : t('Mark as favourite')}</button>
      <p className="font-meta text-[11px] text-muted">{t('Added {createdAt}', { createdAt: fmtDate(a.createdAt, 'd MMM yyyy, HH:mm') })}</p>
    </div>
  )
}

