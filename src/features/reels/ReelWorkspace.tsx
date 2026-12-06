import { useMemo } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, Camera, Copy, MoreHorizontal, Trash2 } from 'lucide-react'
import { Badge, Button, EmptyState, IconButton, Menu, PageContainer, Tabs } from '@/components/ui'
import { DemoBadge } from '@/components/shared/badges'
import { repo, useRow, useTable } from '@/data/store'
import type { ReelProject } from '@/data/schema'
import { shotlistStats } from '@/lib/filming'
import { relDay } from '@/lib/dates'
import { deleteReel, duplicateReel } from '@/services/reels'
import { attempt, confirmDialog, toast } from '@/stores/ui'
import { STATUS_LABEL, STATUS_TONE } from './status'
import { ShotlistTab } from './workspace/Shotlist'
import { FootageTab, HooksTab, OverviewTab, PublishTab, StoryboardTab } from './workspace/Panels'
import { CaptionPanel } from './publish/CaptionPanel'
import { CoverCreator } from './publish/CoverCreator'
import { t } from '@/i18n'
import { labelize } from '@/lib/utils'

type Tab = 'overview' | 'shotlist' | 'storyboard' | 'hooks' | 'caption' | 'cover' | 'footage' | 'publish'

export default function ReelWorkspace() {
  const { id } = useParams()
  const reel = useRow('reels', id)
  if (reel === undefined) return <PageContainer><div className="h-96 animate-pulse rounded-2xl bg-paper-2" /></PageContainer>
  if (reel === null) return <PageContainer><EmptyState title={t('Reel not found')} description={t('It may have been deleted.')} action={<Link to="/reels"><Button>{t('All reels')}</Button></Link>} /></PageContainer>
  return <Workspace reel={reel} />
}

function Workspace({ reel }: { reel: ReelProject }) {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'overview'
  const allShots = useTable('shots')
  const shots = useMemo(() => allShots.filter((s) => s.reelId === reel.id), [allShots, reel.id])
  const recipe = useRow('recipes', reel.recipeId) ?? undefined
  const footage = useTable('media').filter((m) => m.reelId === reel.id).length
  const st = shotlistStats(shots)

  return (
    <PageContainer wide>
      <div className="mb-5 flex items-center justify-between gap-3">
        <Link to="/reels" className="inline-flex items-center gap-1.5 font-meta text-[12.5px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-3.5" />{' '}{t('Reel Director')}</Link>
        <div className="flex items-center gap-2">
          <Button variant="primary" icon={<Camera />} onClick={() => nav(`/filming/${reel.id}`)} disabled={!shots.length}>{t('Filming mode')}</Button>
          <Menu
            trigger={(p) => <IconButton {...p} label={t('More')}><MoreHorizontal /></IconButton>}
            items={[
              { label: t('Duplicate'), icon: <Copy />, onClick: () => attempt(async () => { const c = await duplicateReel(reel); nav(`/reels/${c.id}`) }) },
              'divider',
              { label: t('Delete reel'), icon: <Trash2 />, danger: true, onClick: async () => { if (await confirmDialog({ title: t('Delete “{name}”?', { name: reel.title }), description: t('The shotlist is deleted too. Footage stays in the Media Library.'), confirmLabel: t('Delete'), tone: 'danger' })) { await deleteReel(reel.id); toast.success(t('Reel deleted')); nav('/reels') } } },
            ]}
          />
        </div>
      </div>
      <div className="mb-6">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Badge tone={STATUS_TONE[reel.status]}>{STATUS_LABEL[reel.status]}</Badge>
          {reel.isDemo && <DemoBadge />}
          <span className="font-meta text-[12px] text-muted">{reel.settings.targetLengthSec} s · {labelize(reel.settings.orientation)} · {labelize(reel.settings.platform)}{reel.filmingDate && reel.status !== 'published' ? ' · ' + t('filming {date}', { date: relDay(reel.filmingDate) }) : ''}{st.total ? ' · ' + t('{done}/{total} shots done', { done: st.done, total: st.total }) : ''}</span>
        </div>
        <input
          className="display w-full border-0 bg-transparent text-[44px] leading-tight outline-none md:text-[52px]"
          defaultValue={reel.title}
          key={reel.id}
          onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== reel.title) repo.update('reels', reel.id, { title: v }); else e.target.value = reel.title }}
          aria-label={t('Reel title')}
        />
      </div>
      <Tabs
        className="mb-7"
        value={tab}
        onChange={(v) => setParams({ tab: v }, { replace: true })}
        tabs={[
          { value: 'overview', label: t('Overview') },
          { value: 'shotlist', label: t('Shotlist'), count: shots.length },
          { value: 'storyboard', label: t('Storyboard') },
          { value: 'hooks', label: t('Hooks') },
          { value: 'caption', label: t('Caption') },
          { value: 'cover', label: t('Cover') },
          { value: 'footage', label: t('Footage'), count: footage },
          { value: 'publish', label: t('Publish') },
        ]}
      />
      {tab === 'overview' && <OverviewTab reel={reel} recipe={recipe} shots={shots} />}
      {tab === 'shotlist' && <ShotlistTab reel={reel} shots={shots} recipe={recipe} />}
      {tab === 'storyboard' && <StoryboardTab reel={reel} shots={shots} recipe={recipe} />}
      {tab === 'hooks' && <HooksTab reel={reel} recipe={recipe} />}
      {tab === 'caption' && <CaptionPanel reel={reel} recipe={recipe} key={reel.id} />}
      {tab === 'cover' && <CoverCreator reel={reel} defaultAssetId={recipe?.coverAssetId} key={reel.id} />}
      {tab === 'footage' && <FootageTab reel={reel} shots={shots} />}
      {tab === 'publish' && <PublishTab reel={reel} recipe={recipe} shots={shots} />}
    </PageContainer>
  )
}
