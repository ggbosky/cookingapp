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

type Tab = 'overview' | 'shotlist' | 'storyboard' | 'hooks' | 'caption' | 'cover' | 'footage' | 'publish'

export default function ReelWorkspace() {
  const { id } = useParams()
  const reel = useRow('reels', id)
  if (reel === undefined) return <PageContainer><div className="h-96 animate-pulse rounded-2xl bg-paper-2" /></PageContainer>
  if (reel === null) return <PageContainer><EmptyState title="Reel not found" description="It may have been deleted." action={<Link to="/reels"><Button>All reels</Button></Link>} /></PageContainer>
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
        <Link to="/reels" className="inline-flex items-center gap-1.5 font-meta text-[12.5px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-3.5" /> Reel Director</Link>
        <div className="flex items-center gap-2">
          <Button variant="primary" icon={<Camera />} onClick={() => nav(`/filming/${reel.id}`)} disabled={!shots.length}>Filming mode</Button>
          <Menu
            trigger={(p) => <IconButton {...p} label="More"><MoreHorizontal /></IconButton>}
            items={[
              { label: 'Duplicate', icon: <Copy />, onClick: () => attempt(async () => { const c = await duplicateReel(reel); nav(`/reels/${c.id}`) }) },
              'divider',
              { label: 'Delete reel', icon: <Trash2 />, danger: true, onClick: async () => { if (await confirmDialog({ title: `Delete “${reel.title}”?`, description: 'The shotlist is deleted too. Footage stays in the Media Library.', confirmLabel: 'Delete', tone: 'danger' })) { await deleteReel(reel.id); toast.success('Reel deleted'); nav('/reels') } } },
            ]}
          />
        </div>
      </div>
      <div className="mb-6">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Badge tone={STATUS_TONE[reel.status]}>{STATUS_LABEL[reel.status]}</Badge>
          {reel.isDemo && <DemoBadge />}
          <span className="font-meta text-[12px] text-muted">{reel.settings.targetLengthSec}s · {reel.settings.orientation} · {reel.settings.platform}{reel.filmingDate && reel.status !== 'published' ? ` · filming ${relDay(reel.filmingDate)}` : ''}{st.total ? ` · ${st.done}/${st.total} shots done` : ''}</span>
        </div>
        <input
          className="display w-full border-0 bg-transparent text-[44px] leading-tight outline-none md:text-[52px]"
          defaultValue={reel.title}
          key={reel.id}
          onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== reel.title) repo.update('reels', reel.id, { title: v }); else e.target.value = reel.title }}
          aria-label="Reel title"
        />
      </div>
      <Tabs
        className="mb-7"
        value={tab}
        onChange={(v) => setParams({ tab: v }, { replace: true })}
        tabs={[
          { value: 'overview', label: 'Overview' },
          { value: 'shotlist', label: 'Shotlist', count: shots.length },
          { value: 'storyboard', label: 'Storyboard' },
          { value: 'hooks', label: 'Hooks' },
          { value: 'caption', label: 'Caption' },
          { value: 'cover', label: 'Cover' },
          { value: 'footage', label: 'Footage', count: footage },
          { value: 'publish', label: 'Publish' },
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
