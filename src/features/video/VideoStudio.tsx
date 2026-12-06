import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Clapperboard, Film, Upload, Sparkles } from 'lucide-react'
import { Badge, Button, Card, EmptyState, PageContainer, PageHeader, Section, Select } from '@/components/ui'
import { FileDrop } from '@/components/shared/media'
import { PreparedBadge, DemoBadge } from '@/components/shared/badges'
import { RecipeCover } from '@/components/shared/pickers'
import { useTable } from '@/data/store'
import { ACCEPTED_MEDIA, importFiles } from '@/services/media'
import { bytes, duration, sum } from '@/lib/utils'
import { toast } from '@/stores/ui'
import { STATUS_LABEL, STATUS_TONE } from '@/features/reels/status'
import { pickMimeType, timelineLength } from './engine'
import { t, tn, tr } from '@/i18n'

export default function VideoStudio() {
  const nav = useNavigate()
  const reels = useTable('reels')
  const recipes = useTable('recipes')
  const media = useTable('media')
  const [target, setTarget] = useState('')
  const [importing, setImporting] = useState<string | null>(null)
  const fmt = pickMimeType()
  const projects = reels.filter((r) => r.status !== 'idea' && r.status !== 'planned').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const upload = async (files: File[]) => {
    setImporting('…')
    const { ok, errors } = await importFiles(files, { reelId: target || undefined, category: 'raw' }, (d, tt) => setImporting(`${d}/${tt}`))
    setImporting(null)
    errors.forEach((e) => toast.error(t('Import failed'), e))
    if (ok.length) toast.success(tn(ok.length, '{n} file imported', '{n} files imported'), target ? t('Linked to the selected reel.') : t('Find them in the Media Library.'))
  }
  return (
    <PageContainer wide>
      <PageHeader eyebrow={t('Create')} title={t('Video Studio')} description={t('Import footage, review clips, assemble the timeline and export a real 9:16 video — all on this device.')} />
      <div className="mb-8 grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <div className="mb-3 flex flex-wrap items-center gap-3"><span className="eyebrow">{t('Import footage')}</span><Select className="ml-auto w-[240px]" value={target} onChange={(e) => setTarget(e.target.value)} options={[{ value: '', label: t('Not linked to a reel') }, ...reels.map((r) => ({ value: r.id, label: r.title }))]} /></div>
          <FileDrop accept={ACCEPTED_MEDIA} onFiles={upload} disabled={!!importing}>
            <div className="py-8 text-center"><Upload className="mx-auto mb-2 size-6 text-muted" /><div className="text-[14px] font-medium">{importing ? t('Importing {progress}…', { progress: importing }) : t('Drop MP4, MOV, WebM clips or photos')}</div><div className="text-[12px] text-muted">{t('Files stay on this device (browser storage). Metadata, duration and a thumbnail are read automatically.')}</div></div>
          </FileDrop>
        </Card>
        <Card className="space-y-3 text-[13px]">
          <div className="eyebrow">{t('Export capability')}</div>
          {fmt ? <p>{tr('This browser exports {format} at 1080×1920, 30 or 60 fps.', { format: <b>{fmt.ext.toUpperCase()}</b> })}</p> : <p className="text-rose">{t('This browser cannot record video — export is unavailable. Editing still works and is saved.')}</p>}
          <div className="border-t border-line pt-3"><div className="mb-1.5 flex items-center gap-2"><Sparkles className="size-3.5 text-muted" /><span className="font-meta text-[12px] font-semibold">{t('AI editing')}</span><PreparedBadge /></div><p className="text-[12px] text-muted">{t('Automatic best-take selection, beat sync and subtitles are planned. Today’s tools are manual and rule-based.')}</p></div>
        </Card>
      </div>
      <Section title={t('Edit projects')} description={t('Every reel that reached filming has an edit project.')}>
        {projects.length === 0 ? (
          <EmptyState icon={<Clapperboard />} title={t('No edit projects yet')} description={t('Reels appear here once they move past planning.')} action={<Link to="/reels"><Button>{t('Open Reel Director')}</Button></Link>} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((r) => {
              const clips = media.filter((m) => m.reelId === r.id && m.kind === 'video')
              const final = media.find((m) => m.reelId === r.id && m.category === 'final' && m.kind === 'video')
              return (
                <Card key={r.id} interactive padded={false} className="flex overflow-hidden" onClick={() => nav(`/video/${r.id}`)}>
                  <RecipeCover recipe={{ title: r.title, coverAssetId: r.coverAssetId ?? recipes.find((x) => x.id === r.recipeId)?.coverAssetId }} rounded={false} className="w-28 shrink-0" />
                  <div className="min-w-0 flex-1 p-4">
                    <div className="mb-1 flex flex-wrap gap-1"><Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>{r.isDemo && <DemoBadge />}{final && <Badge tone="sage">{t('Exported')}</Badge>}</div>
                    <div className="truncate font-display text-[21px]">{r.title}</div>
                    <div className="mt-1 font-meta text-[11.5px] text-muted">{t('{length} clips · {0} raw · {02}', { length: clips.length, '0': duration(sum(clips.map((c) => c.durationSec ?? 0))), '02': bytes(sum(clips.map((c) => c.size))) })}</div>
                    <div className="font-meta text-[11.5px] text-muted">{r.edit?.clips.length ? t('Timeline {length}', { length: duration(timelineLength(r.edit)) }) : t('Timeline empty')}</div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </Section>
      <p className="mt-8 flex items-center gap-1.5 text-[12px] text-muted"><Film className="size-3.5" />{t('Large files: browsers limit storage per site. Check usage in Settings → Data.')}</p>
    </PageContainer>
  )
}
