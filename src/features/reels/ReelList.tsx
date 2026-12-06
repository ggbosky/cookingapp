import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Camera, Clapperboard, Copy, Kanban, List, MoreHorizontal, Plus, Trash2, Type, Palette, Send } from 'lucide-react'
import { Badge, Button, Card, EmptyState, IconButton, Menu, PageContainer, PageHeader, Progress, SearchInput, Segmented, Select } from '@/components/ui'
import { DemoBadge } from '@/components/shared/badges'
import { RecipeCover } from '@/components/shared/pickers'
import { useTable } from '@/data/store'
import { CONTENT_STATUSES, type ReelProject } from '@/data/schema'
import { shotlistStats } from '@/lib/filming'
import { fmtDate, relDay } from '@/lib/dates'
import { cn, matches } from '@/lib/utils'
import { deleteReel, duplicateReel } from '@/services/reels'
import { attempt, confirmDialog, toast } from '@/stores/ui'
import { CreateReelModal } from './CreateReelModal'
import { STATUS_LABEL, STATUS_TONE } from './status'
import { t } from '@/i18n'

export default function ReelList() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const reels = useTable('reels')
  const recipes = useTable('recipes')
  const shots = useTable('shots')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('active')
  const [view, setView] = useState<'board' | 'list'>('board')
  const creating = params.get('new') === '1'

  const list = useMemo(() => {
    let l = reels.filter((r) => matches(q, r.title, r.concept?.idea, r.notes))
    if (status === 'active') l = l.filter((r) => r.status !== 'published')
    else if (status !== 'all') l = l.filter((r) => r.status === status)
    return [...l].sort((a, b) => (a.filmingDate ?? a.publishDate ?? '9').localeCompare(b.filmingDate ?? b.publishDate ?? '9') || b.updatedAt.localeCompare(a.updatedAt))
  }, [reels, q, status])

  const cover = (r: ReelProject) => r.coverAssetId ?? recipes.find((x) => x.id === r.recipeId)?.coverAssetId
  const stats = (r: ReelProject) => shotlistStats(shots.filter((s) => s.reelId === r.id))

  const actions = (r: ReelProject) => [
    { label: t('Open filming mode'), icon: <Camera />, onClick: () => nav(`/filming/${r.id}`) },
    { label: t('Duplicate'), icon: <Copy />, onClick: () => attempt(async () => { const c = await duplicateReel(r); toast.success(t('Reel duplicated')); nav(`/reels/${c.id}`) }) },
    'divider' as const,
    { label: t('Delete'), icon: <Trash2 />, danger: true, onClick: async () => { if (await confirmDialog({ title: t('Delete “{name}”?', { name: r.title }), description: t('Its shotlist and calendar events are deleted too. Media files stay in your library.'), confirmLabel: t('Delete reel'), tone: 'danger' })) { await deleteReel(r.id); toast.success(t('Reel deleted')) } } },
  ]

  const columns: Array<[string, ReelProject['status'][]]> = [
    ['Ideas', ['idea']],
    ['Planned', ['planned', 'shopping']],
    ['Ready to film', ['ready_to_film', 'filming']],
    ['Editing', ['editing', 'review']],
    ['Ready to publish', ['ready_to_publish']],
    ['Published', ['published']],
  ]

  return (
    <PageContainer wide>
      <PageHeader
        eyebrow={t('Create')}
        title={t('Reel Director')}
        description={t('Plan every Reel from concept to shotlist — then film it in the most efficient order.')}
        actions={
          <>
            <Button icon={<Type />} onClick={() => nav('/reels/hooks')}>{t('Hook Lab')}</Button>
            <Button icon={<Send />} onClick={() => nav('/reels/publish')}>{t('Caption & Cover')}</Button>
            <Button icon={<Palette />} onClick={() => nav('/reels/styling')}>{t('Food Styling')}</Button>
            <Button variant="primary" icon={<Plus />} onClick={() => setParams({ new: '1' })}>{t('New reel')}</Button>
          </>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-2.5">
        <SearchInput value={q} onChange={setQ} placeholder={t('Search reels…')} className="w-full md:w-[280px]" />
        {view === 'list' && <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-[170px]" options={[{ value: 'active', label: t('In progress') }, { value: 'all', label: t('All') }, ...CONTENT_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))]} />}
        <div className="ml-auto"><Segmented size="sm" value={view} onChange={setView} options={[{ value: 'board', label: <Kanban className="size-4" /> }, { value: 'list', label: <List className="size-4" /> }]} /></div>
      </div>

      {reels.length === 0 ? (
        <EmptyState icon={<Clapperboard />} title={t('No reels yet')} description={t('Create a Reel from a recipe — you’ll get a concept, a recipe-specific shotlist and a storyboard.')} action={<Button variant="primary" icon={<Plus />} onClick={() => setParams({ new: '1' })}>{t('New reel')}</Button>} />
      ) : view === 'board' ? (
        <div className="scrollbar-none -mx-2 flex gap-4 overflow-x-auto px-2 pb-4">
          {columns.map(([label, sts]) => {
            const col = reels.filter((r) => sts.includes(r.status) && matches(q, r.title))
            return (
              <div key={label} className="w-[272px] shrink-0">
                <div className="mb-3 flex items-center justify-between px-1"><span className="font-meta text-[12.5px] font-bold">{t(label)}</span><span className="num font-meta text-[12px] text-muted">{col.length}</span></div>
                <div className="space-y-3">
                  {col.map((r) => {
                    const st = stats(r)
                    return (
                      <Card key={r.id} padded={false} interactive className="overflow-hidden" onClick={() => nav(`/reels/${r.id}`)}>
                        <RecipeCover recipe={{ title: r.title, coverAssetId: cover(r) }} rounded={false} className="h-28" />
                        <div className="p-3.5">
                          <div className="mb-1.5 flex flex-wrap gap-1"><Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>{r.isDemo && <DemoBadge />}</div>
                          <div className="font-display text-[19px] leading-tight">{r.title}</div>
                          <div className="mt-1 font-meta text-[11px] text-muted">{r.filmingDate && r.status !== 'published' ? t('Film {date}', { date: relDay(r.filmingDate) }) : r.publishDate ? t(r.status === 'published' ? 'Published {date}' : 'Publish {date}', { date: fmtDate(r.publishDate, 'd MMM') }) : t('Not scheduled')}{st.total ? ' · ' + t('{done}/{total} shots', { done: st.done, total: st.total }) : ''}</div>
                          {st.total > 0 && r.status !== 'published' && <Progress className="mt-2" value={st.progress * 100} height={4} />}
                        </div>
                      </Card>
                    )
                  })}
                  {col.length === 0 && <div className="rounded-[14px] border border-dashed border-line py-6 text-center font-meta text-[11.5px] text-faint">{t('Empty')}</div>}
                </div>
              </div>
            )
          })}
        </div>
      ) : list.length === 0 ? (
        <EmptyState compact title={t('No reels match')} />
      ) : (
        <Card padded={false}>
          <ul className="divide-y divide-line">
            {list.map((r) => {
              const st = stats(r)
              return (
                <li key={r.id} className="flex items-center gap-4 px-4 py-3 hover:bg-paper/60">
                  <Link to={`/reels/${r.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                    <RecipeCover recipe={{ title: r.title, coverAssetId: cover(r) }} className="size-12 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2"><span className="truncate text-[14px] font-medium">{r.title}</span>{r.isDemo && <DemoBadge />}</div>
                      <div className="font-meta text-[11.5px] text-muted">{t('{targetLengthSec}s · {videoType} · {total} shots{0}', { targetLengthSec: r.settings.targetLengthSec, videoType: r.settings.videoType, total: st.total, '0': st.retake ? ` · ${st.retake} retakes` : '' })}</div>
                    </div>
                    <div className="hidden w-32 md:block">{st.total > 0 && <Progress value={st.progress * 100} height={4} />}</div>
                    <div className={cn('hidden w-28 text-right font-meta text-[12px] md:block', r.filmingDate ? 'text-ink' : 'text-muted')}>{r.filmingDate ? t('Film {date}', { date: fmtDate(r.filmingDate, 'd MMM') }) : '—'}</div>
                    <div className="hidden w-28 text-right font-meta text-[12px] text-muted md:block">{r.publishDate ? t('Publish {date}', { date: fmtDate(r.publishDate, 'd MMM') }) : '—'}</div>
                    <Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
                  </Link>
                  <Menu trigger={(p) => <IconButton {...p} size="sm" label={t('Reel options')}><MoreHorizontal /></IconButton>} items={actions(r)} />
                </li>
              )
            })}
          </ul>
        </Card>
      )}
      <CreateReelModal open={creating} onClose={() => setParams({}, { replace: true })} initialRecipeId={params.get('recipe') ?? undefined} initialDate={params.get('date') ?? undefined} />
    </PageContainer>
  )
}
