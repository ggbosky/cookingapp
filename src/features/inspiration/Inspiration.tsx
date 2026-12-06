import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft, BookOpen, CalendarPlus, Clapperboard, ExternalLink, ImagePlus, LayoutGrid, Link2, MoreHorizontal, Palette, Plus, StickyNote, Trash2, Type, X, ArrowUp, ArrowDown } from 'lucide-react'
import { Badge, Button, Card, ChipInput, EmptyState, Field, IconButton, Input, Menu, Modal, PageContainer, PageHeader, SearchInput, Segmented, Select, Tabs, Textarea } from '@/components/ui'
import { AssetImage, FileDrop } from '@/components/shared/media'
import { DemoBadge } from '@/components/shared/badges'
import { MediaPicker } from '@/components/shared/pickers'
import { repo, useSettings, useTable } from '@/data/store'
import { PLATFORMS, type InspirationItem, type MoodItem, type Moodboard } from '@/data/schema'
import { importFile } from '@/services/media'
import { emptyRecipe } from '@/services/recipes'
import { createReelFromRecipe } from '@/services/reels'
import { cn, labelize, matches, moveItem, uid, nowIso } from '@/lib/utils'
import { attempt, confirmDialog, toast } from '@/stores/ui'
import { CreateReelModal } from '@/features/reels/CreateReelModal'
import { t } from '@/i18n'

export default function Inspiration() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as 'board' | 'moodboards') ?? 'board'
  return (
    <PageContainer wide>
      <PageHeader eyebrow={t('Organize')} title={t('Inspiration Board')} description={t('Save ideas, screenshots and links — then turn them into recipes, reels, moodboards and plans.')} />
      <Tabs className="mb-6" value={tab} onChange={(v) => setParams(v === 'board' ? {} : { tab: v }, { replace: true })} tabs={[{ value: 'board', label: t('Inspiration'), icon: <LayoutGrid className="size-3.5" /> }, { value: 'moodboards', label: t('Moodboards'), icon: <Palette className="size-3.5" /> }]} />
      {tab === 'board' ? <Board /> : <Moodboards />}
    </PageContainer>
  )
}

const STATUSES = ['new', 'exploring', 'used', 'archived'] as const

function Board() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const items = useTable('inspiration')
  const boards = useTable('moodboards')
  const profile = useSettings('profile')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('active')
  const [kind, setKind] = useState('all')
  const [edit, setEdit] = useState<Partial<InspirationItem> | null>(null)
  const [detail, setDetail] = useState<InspirationItem | null>(null)
  const [planFor, setPlanFor] = useState<InspirationItem | null>(null)
  const [toBoard, setToBoard] = useState<InspirationItem | null>(null)

  useEffect(() => {
    if (params.get('new') === '1') {
      setEdit({ kind: params.get('title') ? 'text' : 'image', title: params.get('title') ?? '', note: params.get('note') ?? '', categories: [], tags: [], status: 'new', source: params.get('title') ? t('Creative director') : '' })
      setParams({}, { replace: true })
    }
    const id = params.get('item')
    if (id) { const it = items.find((i) => i.id === id); if (it) { setDetail(it); setParams({}, { replace: true }) } }
  }, [params, items])

  const list = useMemo(() => {
    let l = items.filter((i) => matches(q, i.title, i.note, i.tags, i.categories, i.source))
    if (status === 'active') l = l.filter((i) => i.status !== 'archived')
    else if (status !== 'all') l = l.filter((i) => i.status === status)
    if (kind !== 'all') l = l.filter((i) => i.kind === kind)
    return [...l].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [items, q, status, kind])

  const toRecipe = (i: InspirationItem) => attempt(async () => {
    const r = await repo.create('recipes', { ...emptyRecipe(profile.defaultServings), title: i.title, description: i.note, status: 'idea', tags: i.tags, coverAssetId: i.assetId, source: { type: 'inspiration', ref: i.id }, history: [{ at: nowIso(), summary: t('Created from inspiration') }] })
    await repo.update('inspiration', i.id, { linkedRecipeId: r.id, status: 'used' })
    toast.success(t('Recipe idea created'), t('Fill in ingredients and steps.'))
    nav(`/recipes/${r.id}/edit`)
  })
  const toReel = (i: InspirationItem) => attempt(async () => {
    const recipe = i.linkedRecipeId ? await repo.get('recipes', i.linkedRecipeId) : undefined
    const { reel } = await createReelFromRecipe(recipe, { title: i.title, generate: !!recipe })
    await repo.update('reels', reel.id, { notes: `Inspiration: ${i.title}\n${i.note}${i.url ? `\n${i.url}` : ''}` })
    await repo.update('inspiration', i.id, { linkedReelId: reel.id, status: 'used' })
    toast.success(t('Reel idea created'))
    nav(`/reels/${reel.id}`)
  })
  const menu = (i: InspirationItem) => [
    { label: t('Turn into recipe'), icon: <BookOpen />, onClick: () => toRecipe(i) },
    { label: t('Turn into reel'), icon: <Clapperboard />, onClick: () => toReel(i) },
    { label: t('Add to moodboard'), icon: <Palette />, onClick: () => setToBoard(i) },
    { label: t('Plan in calendar'), icon: <CalendarPlus />, onClick: () => setPlanFor(i) },
    'divider' as const,
    { label: t('Edit'), icon: <Type />, onClick: () => setEdit(i) },
    { label: t('Delete'), icon: <Trash2 />, danger: true, onClick: async () => { if (await confirmDialog({ title: t('Delete “{name}”?', { name: i.title }), description: t('The image stays in your Media Library.'), confirmLabel: t('Delete'), tone: 'danger' })) repo.remove('inspiration', i.id) } },
  ]

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2.5">
        <SearchInput value={q} onChange={setQ} placeholder={t('Search ideas, tags…')} className="w-full md:w-[280px]" />
        <Select className="w-[140px]" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: 'active', label: t('Active') }, { value: 'all', label: t('All') }, ...STATUSES.map((s) => ({ value: s, label: labelize(s) }))]} />
        <Segmented size="sm" value={kind} onChange={setKind} options={[{ value: 'all', label: t('All') }, { value: 'image', label: t('Images') }, { value: 'link', label: t('Links') }, { value: 'text', label: t('Notes') }]} />
        <Button className="ml-auto" variant="primary" icon={<Plus />} onClick={() => setEdit({ kind: 'image', categories: [], tags: [], status: 'new', source: '', note: '', title: '' })}>{t('Add inspiration')}</Button>
      </div>
      {items.length === 0 ? (
        <EmptyState icon={<ImagePlus />} title={t('Start your swipe file')} description={t('Save screenshots, links and notes. Cookflow doesn’t download content from social networks — add your own screenshot or description.')} action={<Button variant="primary" onClick={() => setEdit({ kind: 'image', categories: [], tags: [], status: 'new', source: '', note: '', title: '' })}>{t('Add inspiration')}</Button>} />
      ) : list.length === 0 ? <EmptyState compact title={t('Nothing matches')} /> : (
        <div className="columns-2 gap-4 md:columns-3 xl:columns-4">
          {list.map((i) => (
            <div key={i.id} className="mb-4 break-inside-avoid">
              <Card padded={false} className="group overflow-hidden">
                {i.kind === 'image' && i.assetId && <button className="block w-full" onClick={() => setDetail(i)}><AssetImage assetId={i.assetId} className="w-full [&_img]:h-auto" preferThumb={false} /></button>}
                <div className="p-3.5">
                  <div className="mb-1.5 flex items-start gap-2">
                    <button className="min-w-0 flex-1 text-left" onClick={() => setDetail(i)}>
                      <div className="flex items-center gap-1.5 font-meta text-[10.5px] font-bold tracking-wide text-muted uppercase">{i.kind === 'link' ? <Link2 className="size-3" /> : i.kind === 'text' ? <StickyNote className="size-3" /> : <ImagePlus className="size-3" />}{i.source || i.kind}</div>
                      <div className={cn('mt-1 leading-snug', i.kind === 'text' ? 'font-display text-[21px]' : 'text-[14px] font-semibold')}>{i.title}</div>
                    </button>
                    <Menu trigger={(p) => <button {...p} className="rounded p-1 text-muted hover:text-ink" aria-label={t('Options')}><MoreHorizontal className="size-4" /></button>} items={menu(i)} />
                  </div>
                  {i.note && <p className="line-clamp-4 text-[12.5px] leading-relaxed text-ink-2">{i.note}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <Badge tone={i.status === 'used' ? 'sage' : i.status === 'exploring' ? 'honey' : 'outline'}>{labelize(i.status)}</Badge>
                    {i.isDemo && <DemoBadge />}
                    {i.tags.slice(0, 3).map((tt) => <span key={tt} className="font-meta text-[11px] text-muted">#{tt}</span>)}
                  </div>
                </div>
              </Card>
            </div>
          ))}
        </div>
      )}
      <ItemEditor value={edit} onClose={() => setEdit(null)} />
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.title} size="lg" eyebrow={detail?.source}>
        {detail && (
          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
            <div>
              {detail.assetId ? <AssetImage assetId={detail.assetId} className="rounded-xl [&_img]:h-auto" preferThumb={false} /> : <div className="rounded-xl bg-paper-2 p-6 font-display text-[24px] leading-snug">{detail.note || detail.title}</div>}
            </div>
            <div className="space-y-3 text-[13px]">
              {detail.note && <p className="whitespace-pre-wrap text-ink-2">{detail.note}</p>}
              {detail.url && /^https?:\/\//.test(detail.url) && <a href={detail.url} target="_blank" rel="noreferrer noopener" className="link inline-flex items-center gap-1">{t('Open link')}{' '}<ExternalLink className="size-3" /></a>}
              <Field label={t('Status')}><Select value={detail.status} onChange={async (e) => { const n = await repo.update('inspiration', detail.id, { status: e.target.value as InspirationItem['status'] }); setDetail(n) }} options={STATUSES.map((s) => ({ value: s, label: labelize(s) }))} /></Field>
              <div className="grid gap-2 pt-2">
                {detail.linkedRecipeId ? <Button onClick={() => nav(`/recipes/${detail.linkedRecipeId}`)}>{t('Open linked recipe')}</Button> : <Button icon={<BookOpen />} onClick={() => toRecipe(detail)}>{t('Turn into recipe')}</Button>}
                {detail.linkedReelId ? <Button onClick={() => nav(`/reels/${detail.linkedReelId}`)}>{t('Open linked reel')}</Button> : <Button icon={<Clapperboard />} onClick={() => toReel(detail)}>{t('Turn into reel')}</Button>}
                <Button icon={<Palette />} onClick={() => { setToBoard(detail); setDetail(null) }}>{t('Add to moodboard')}</Button>
                <Button icon={<CalendarPlus />} onClick={() => { setPlanFor(detail); setDetail(null) }}>{t('Plan in calendar')}</Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
      <Modal open={!!toBoard} onClose={() => setToBoard(null)} title={t('Add to moodboard')} size="sm">
        <div className="grid gap-2">
          {boards.map((b) => <Button key={b.id} className="justify-start" onClick={async () => { if (!toBoard) return; const it: MoodItem = toBoard.assetId ? { id: uid('mi'), kind: 'image', assetId: toBoard.assetId } : { id: uid('mi'), kind: 'note', text: `${toBoard.title}${toBoard.note ? ' — ' + toBoard.note : ''}` }; await repo.update('moodboards', b.id, { items: [...b.items, it] }); toast.success(t('Added to “{name}”', { name: b.name })); setToBoard(null) }}>{b.name}</Button>)}
          <Button variant="primary" icon={<Plus />} onClick={async () => { if (!toBoard) return; const b = await repo.create('moodboards', { name: toBoard.title, description: '', items: toBoard.assetId ? [{ id: uid('mi'), kind: 'image', assetId: toBoard.assetId }] : [{ id: uid('mi'), kind: 'note', text: toBoard.note || toBoard.title }] }); toast.success(t('Moodboard created')); setToBoard(null); nav(`/inspiration?tab=moodboards&board=${b.id}`) }}>{t('New moodboard')}</Button>
        </div>
      </Modal>
      <CreateReelModal open={!!planFor} onClose={() => setPlanFor(null)} initialRecipeId={planFor?.linkedRecipeId} />
    </div>
  )
}

function ItemEditor({ value, onClose }: { value: Partial<InspirationItem> | null; onClose: () => void }) {
  const [v, setV] = useState<Partial<InspirationItem>>({})
  const [busy, setBusy] = useState(false)
  const [pick, setPick] = useState(false)
  useEffect(() => { if (value) setV(value) }, [value])
  const save = async () => {
    if (!v.title?.trim()) return toast.error(t('Give it a short title'))
    if (v.kind === 'link' && v.url && !/^https?:\/\//i.test(v.url)) return toast.error(t('Links must start with http:// or https://'))
    const data = { title: v.title.trim(), kind: v.kind ?? 'text', url: v.url || undefined, platform: v.platform, assetId: v.assetId, source: v.source ?? '', note: v.note ?? '', categories: v.categories ?? [], tags: v.tags ?? [], status: v.status ?? 'new' }
    if (v.id) await repo.update('inspiration', v.id, data)
    else await repo.create('inspiration', data)
    onClose()
  }
  const upload = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setBusy(true)
    const a = await attempt(() => importFile(f, f.name, { category: 'inspiration' }), t('Upload failed'))
    setBusy(false)
    if (a) setV((x) => ({ ...x, assetId: a.id, title: x.title || f.name.replace(/\.[^.]+$/, '') }))
  }
  return (
    <Modal open={!!value} onClose={onClose} title={v.id ? t('Edit inspiration') : t('Add inspiration')} footer={<><Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button><Button variant="primary" onClick={save}>{t('Save')}</Button></>}>
      <div className="grid gap-4">
        <Segmented value={v.kind ?? 'image'} onChange={(k) => setV({ ...v, kind: k })} options={[{ value: 'image', label: t('Image') }, { value: 'link', label: t('Link') }, { value: 'text', label: t('Note / idea') }]} />
        {v.kind === 'image' && (
          v.assetId ? (
            <div className="flex items-center gap-3"><AssetImage assetId={v.assetId} className="size-20 rounded-lg" /><Button size="sm" onClick={() => setV({ ...v, assetId: undefined })}>{t('Replace')}</Button></div>
          ) : (
            <div className="grid gap-2">
              <FileDrop accept="image/*" multiple={false} onFiles={upload} disabled={busy}><div className="py-5 text-center text-[13px] text-muted">{busy ? t('Uploading…') : t('Drop a screenshot or photo, or paste from the clipboard after clicking here')}</div></FileDrop>
              <Button size="sm" variant="ghost" onClick={() => setPick(true)}>{t('Choose from Media Library')}</Button>
            </div>
          )
        )}
        {v.kind === 'link' && (
          <>
            <Field label={t('URL')} hint={t('Only the link is saved. Cookflow does not download videos or images from Instagram, TikTok or other platforms.')}><Input value={v.url ?? ''} onChange={(e) => setV({ ...v, url: e.target.value })} placeholder="https://…" /></Field>
            <Field label={t('Platform')}><Select value={v.platform ?? 'web'} onChange={(e) => setV({ ...v, platform: e.target.value as InspirationItem['platform'] })} options={PLATFORMS.map((p) => ({ value: p, label: labelize(p) }))} /></Field>
          </>
        )}
        <Field label={t('Title')} required><Input value={v.title ?? ''} onChange={(e) => setV({ ...v, title: e.target.value })} placeholder={t('What caught your eye?')} /></Field>
        <Field label={t('Note')}><Textarea rows={3} value={v.note ?? ''} onChange={(e) => setV({ ...v, note: e.target.value })} placeholder={t('Why it works, what you’d do differently…')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('Source')}><Input value={v.source ?? ''} onChange={(e) => setV({ ...v, source: e.target.value })} placeholder={t('e.g. @creator, cookbook')} /></Field>
          <Field label={t('Status')}><Select value={v.status ?? 'new'} onChange={(e) => setV({ ...v, status: e.target.value as InspirationItem['status'] })} options={STATUSES.map((s) => ({ value: s, label: labelize(s) }))} /></Field>
        </div>
        <Field label={t('Tags')}><ChipInput value={v.tags ?? []} onChange={(tt) => setV({ ...v, tags: tt })} /></Field>
      </div>
      <MediaPicker open={pick} onClose={() => setPick(false)} kind="image" uploadCategory="inspiration" onPick={([a]) => a && setV((x) => ({ ...x, assetId: a.id }))} />
    </Modal>
  )
}

/* ───────────────────────── Moodboards ───────────────────────── */

function Moodboards() {
  const [params, setParams] = useSearchParams()
  const boards = useTable('moodboards')
  const active = boards.find((b) => b.id === params.get('board'))
  const [name, setName] = useState<string | null>(null)
  if (active) return <BoardEditor b={active} onBack={() => setParams({ tab: 'moodboards' })} />
  return (
    <div>
      <div className="mb-5 flex justify-end"><Button variant="primary" icon={<Plus />} onClick={() => setName('')}>{t('New moodboard')}</Button></div>
      {boards.length === 0 ? (
        <EmptyState icon={<Palette />} title={t('No moodboards yet')} description={t('Collect images, colours and notes for a series, a season or a brand collaboration.')} action={<Button variant="primary" onClick={() => setName('')}>{t('Create moodboard')}</Button>} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {boards.map((b) => {
            const imgs = b.items.filter((i) => i.kind === 'image').slice(0, 4)
            const pal = b.items.find((i) => i.kind === 'palette')
            return (
              <Card key={b.id} interactive padded={false} className="overflow-hidden" onClick={() => setParams({ tab: 'moodboards', board: b.id })}>
                <div className="grid h-48 grid-cols-2 grid-rows-2 gap-0.5 bg-paper-2">{[0, 1, 2, 3].map((k) => (imgs[k] ? <AssetImage key={k} assetId={imgs[k].assetId} className="h-full" preferThumb /> : <div key={k} className="bg-paper-3/30" />))}</div>
                {pal?.colors && <div className="flex h-2">{pal.colors.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</div>}
                <div className="p-4"><div className="flex items-center gap-2"><h3 className="font-display text-[24px] leading-tight">{b.name}</h3>{b.isDemo && <DemoBadge />}</div><p className="mt-0.5 text-[12.5px] text-muted">{b.description || `${b.items.length} items`}</p></div>
              </Card>
            )
          })}
        </div>
      )}
      <Modal open={name !== null} onClose={() => setName(null)} title={t('New moodboard')} size="sm" footer={<><Button variant="ghost" onClick={() => setName(null)}>{t('Cancel')}</Button><Button variant="primary" onClick={async () => { if (!name?.trim()) return toast.error(t('Name is required')); const b = await repo.create('moodboards', { name: name.trim(), description: '', items: [] }); setName(null); setParams({ tab: 'moodboards', board: b.id }) }}>{t('Create')}</Button></>}>
        <Field label={t('Name')}><Input autoFocus value={name ?? ''} onChange={(e) => setName(e.target.value)} placeholder={t('e.g. Christmas 2026')} /></Field>
      </Modal>
    </div>
  )
}

function BoardEditor({ b, onBack }: { b: Moodboard; onBack: () => void }) {
  const [pick, setPick] = useState(false)
  const [note, setNote] = useState('')
  const [colors, setColors] = useState<string[]>(['#EFEBE3', '#78836A', '#B0705A'])
  const upd = (items: MoodItem[]) => repo.update('moodboards', b.id, { items })
  return (
    <div>
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 font-meta text-[12.5px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-3.5" />{' '}{t('All moodboards')}</button>
      <div className="mb-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div>
          <input className="display w-full bg-transparent text-[44px] leading-tight outline-none" defaultValue={b.name} onBlur={(e) => e.target.value.trim() && repo.update('moodboards', b.id, { name: e.target.value.trim() })} aria-label={t('Moodboard name')} />
          <input className="w-full bg-transparent text-[14px] text-muted outline-none" defaultValue={b.description} placeholder={t('Add a description')} onBlur={(e) => repo.update('moodboards', b.id, { description: e.target.value })} aria-label={t('Description')} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={<ImagePlus />} onClick={() => setPick(true)}>{t('Images')}</Button>
          <Button variant="ghost" icon={<Trash2 />} onClick={async () => { if (await confirmDialog({ title: t('Delete “{name}”?', { name: b.name }), description: t('Images stay in your Media Library.'), confirmLabel: t('Delete'), tone: 'danger' })) { await repo.remove('moodboards', b.id); onBack() } }}>{t('Delete')}</Button>
        </div>
      </div>
      <Card className="mb-6 grid gap-4 md:grid-cols-2">
        <div className="flex gap-2"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Add a note or keyword…')} onKeyDown={(e) => { if (e.key === 'Enter' && note.trim()) { upd([...b.items, { id: uid('mi'), kind: 'note', text: note.trim() }]); setNote('') } }} /><Button onClick={() => { if (note.trim()) { upd([...b.items, { id: uid('mi'), kind: 'note', text: note.trim() }]); setNote('') } }}>{t('Add note')}</Button></div>
        <div className="flex items-center gap-2">
          {colors.map((c, i) => <input key={i} type="color" value={c} onChange={(e) => setColors(colors.map((x, j) => (j === i ? e.target.value : x)))} className="h-9 w-10 cursor-pointer rounded border border-line" aria-label={t('Colour {n}', { n: i + 1 })} />)}
          <IconButton size="sm" label={t('Add colour')} onClick={() => colors.length < 6 && setColors([...colors, '#FFFFFF'])}><Plus /></IconButton>
          <Button onClick={() => upd([...b.items, { id: uid('mi'), kind: 'palette', colors }])}>{t('Add palette')}</Button>
        </div>
      </Card>
      {b.items.length === 0 ? <EmptyState compact title={t('Empty board')} description={t('Add images, notes and colour palettes.')} /> : (
        <div className="columns-2 gap-4 md:columns-3 xl:columns-4">
          {b.items.map((it, idx) => (
            <div key={it.id} className="group relative mb-4 break-inside-avoid">
              {it.kind === 'image' ? <AssetImage assetId={it.assetId} className="rounded-[14px] [&_img]:h-auto" preferThumb={false} />
                : it.kind === 'palette' ? <div className="flex h-28 overflow-hidden rounded-[14px]">{it.colors?.map((c) => <div key={c} className="flex flex-1 items-end p-1.5" style={{ background: c }}><span className="rounded bg-white/80 px-1 font-meta text-[9.5px]">{c}</span></div>)}</div>
                : <div className={cn('rounded-[14px] p-5', it.kind === 'text' ? 'bg-ink text-paper font-display text-[26px] leading-tight' : 'bg-white border border-line text-[14px] leading-relaxed text-ink-2')}>{it.text}</div>}
              <div className="absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <IconButton size="xs" variant="secondary" label={t('Move earlier')} disabled={idx === 0} onClick={() => upd(moveItem(b.items, idx, idx - 1))}><ArrowUp /></IconButton>
                <IconButton size="xs" variant="secondary" label={t('Move later')} disabled={idx === b.items.length - 1} onClick={() => upd(moveItem(b.items, idx, idx + 1))}><ArrowDown /></IconButton>
                <IconButton size="xs" variant="secondary" label={t('Remove')} onClick={() => upd(b.items.filter((x) => x.id !== it.id))}><X /></IconButton>
              </div>
            </div>
          ))}
        </div>
      )}
      <MediaPicker open={pick} onClose={() => setPick(false)} kind="image" multiple uploadCategory="moodboard" onPick={(as) => upd([...b.items, ...as.map((a) => ({ id: uid('mi'), kind: 'image' as const, assetId: a.id }))])} />
    </div>
  )
}
