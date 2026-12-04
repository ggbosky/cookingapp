import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Clapperboard, PenLine } from 'lucide-react'
import { Button, Card, EmptyState, Modal, PageContainer, PageHeader, Tabs } from '@/components/ui'
import { RecipeCover } from '@/components/shared/pickers'
import { useRow, useTable } from '@/data/store'
import { CaptionPanel } from './publish/CaptionPanel'
import { CoverCreator } from './publish/CoverCreator'
import { STATUS_LABEL } from './status'

export default function PublishStudio() {
  const [params, setParams] = useSearchParams()
  const reels = useTable('reels')
  const recipes = useTable('recipes')
  const reel = useRow('reels', params.get('reel')) ?? undefined
  const recipe = useRow('recipes', reel?.recipeId ?? params.get('recipe')) ?? undefined
  const tab = (params.get('tab') as 'caption' | 'cover') ?? 'caption'
  const [pick, setPick] = useState(false)
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); n.set(k, v); setParams(n, { replace: true }) }
  return (
    <PageContainer wide>
      <PageHeader eyebrow="Reel Director" title="Caption & Cover Studio" description="Write captions in your own voice and design covers that look good on the profile grid." actions={<Link to="/settings?tab=brand"><Button variant="ghost" icon={<PenLine />}>Writing style & brand</Button></Link>} />
      <Card className="mb-6 flex items-center gap-4">
        {reel ? <RecipeCover recipe={{ title: reel.title, coverAssetId: reel.coverAssetId ?? recipe?.coverAssetId }} className="size-14 shrink-0" /> : null}
        <div className="min-w-0 flex-1"><div className="eyebrow">Reel</div><div className="truncate font-display text-[24px]">{reel?.title ?? 'Choose a reel'}</div>{reel && !recipe && <div className="text-[12px] text-muted">This reel has no recipe linked — captions need one.</div>}</div>
        <Button variant={reel ? 'secondary' : 'primary'} onClick={() => setPick(true)}>{reel ? 'Change reel' : 'Choose reel'}</Button>
      </Card>
      {!reel ? (
        <EmptyState icon={<Clapperboard />} title="Pick a reel to work on" description="Captions and covers are saved to the reel and included in its export package." action={reels.length ? <Button variant="primary" onClick={() => setPick(true)}>Choose reel</Button> : <Link to="/reels?new=1"><Button variant="primary">Create a reel</Button></Link>} />
      ) : (
        <>
          <Tabs className="mb-6" value={tab} onChange={(v) => set('tab', v)} tabs={[{ value: 'caption', label: 'Caption' }, { value: 'cover', label: 'Cover' }]} />
          {tab === 'caption' ? <CaptionPanel reel={reel} recipe={recipe} key={reel.id} /> : <CoverCreator reel={reel} defaultAssetId={recipe?.coverAssetId} key={reel.id} />}
        </>
      )}
      <Modal open={pick} onClose={() => setPick(false)} title="Choose a reel" size="md">
        <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
          {reels.length === 0 && <li className="py-6 text-center text-[13px] text-muted">No reels yet.</li>}
          {[...reels].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((r) => (
            <li key={r.id}>
              <button className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-paper/60" onClick={() => { set('reel', r.id); setPick(false) }}>
                <RecipeCover recipe={{ title: r.title, coverAssetId: r.coverAssetId ?? recipes.find((x) => x.id === r.recipeId)?.coverAssetId }} className="size-10 shrink-0" />
                <span className="flex-1 truncate text-[13.5px]">{r.title}</span>
                <span className="font-meta text-[11.5px] text-muted">{STATUS_LABEL[r.status]}</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </PageContainer>
  )
}
