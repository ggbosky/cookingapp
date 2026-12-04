import { useMemo, useState } from 'react'
import { FlaskConical, Pencil, Plus, Trash2, X } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, IconButton, Input, Modal, PageContainer, PageHeader, Segmented, Select, Textarea } from '@/components/ui'
import { DemoBadge } from '@/components/shared/badges'
import { repo, useTable } from '@/data/store'
import type { Experiment, PerformanceRecord } from '@/data/schema'
import { engagementRate } from '@/lib/analytics'
import { avg, formatNumber, labelize, pct, uid } from '@/lib/utils'
import { fmtDate } from '@/lib/dates'
import { confirmDialog, toast } from '@/stores/ui'

type Metric = Experiment['metric']
const METRICS: Metric[] = ['views', 'saves', 'shares', 'engagement', 'avgWatchTimeSec', 'followersGained']
const METRIC_LABEL: Record<Metric, string> = { views: 'Views', saves: 'Saves', shares: 'Shares', engagement: 'Engagement rate', avgWatchTimeSec: 'Avg watch time', followersGained: 'New followers' }
const TEMPLATES = [
  { title: 'Face in the first second vs. food first', variable: 'Opening shot', hypothesis: 'Starting with my face makes people stay longer.', variants: ['Face first', 'Food first'], metric: 'avgWatchTimeSec' as Metric },
  { title: 'Short vs. long video', variable: 'Length', hypothesis: 'Videos under 20 s get more views.', variants: ['Under 20 s', '35–45 s'], metric: 'views' as Metric },
  { title: 'Text hook vs. voice hook', variable: 'Hook delivery', hypothesis: 'A spoken hook gets more saves than on-screen text.', variants: ['On-screen text', 'Voiceover'], metric: 'saves' as Metric },
  { title: 'Recipe in caption vs. "comment for recipe"', variable: 'Caption CTA', hypothesis: 'Full recipe in the caption gets more saves.', variants: ['Full recipe', 'Comment keyword'], metric: 'saves' as Metric },
]

export function metricValue(r: PerformanceRecord, m: Metric) {
  return m === 'engagement' ? engagementRate(r) : r[m]
}
const fmt = (v: number, m: Metric) => (m === 'engagement' ? pct(v) : m === 'avgWatchTimeSec' ? `${v.toFixed(1)} s` : formatNumber(Math.round(v)))

export default function Experiments() {
  const experiments = useTable('experiments')
  const records = useTable('performance')
  const [edit, setEdit] = useState<Partial<Experiment> | null>(null)
  const [filter, setFilter] = useState<'all' | Experiment['status']>('all')
  const list = experiments.filter((e) => filter === 'all' || e.status === filter).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return (
    <PageContainer>
      <PageHeader eyebrow="Grow" title="Experiment Lab" description="Test one thing at a time. Link each variant to the videos that used it and compare real recorded results." actions={<Button variant="primary" icon={<Plus />} onClick={() => setEdit(blank())}>New experiment</Button>} />
      <Segmented className="mb-6" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'planned', label: 'Planned' }, { value: 'running', label: 'Running' }, { value: 'done', label: 'Done' }]} />
      {experiments.length === 0 ? (
        <div className="space-y-6">
          <EmptyState icon={<FlaskConical />} title="No experiments yet" description="Pick a starting point below or create your own." action={<Button variant="primary" icon={<Plus />} onClick={() => setEdit(blank())}>New experiment</Button>} />
          <Templates onPick={setEdit} />
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((e) => <ExperimentCard key={e.id} e={e} records={records} onEdit={() => setEdit(e)} />)}
          {list.length === 0 && <p className="text-[13px] text-muted">Nothing with this status.</p>}
          <div className="pt-6"><Templates onPick={setEdit} /></div>
        </div>
      )}
      <ExperimentModal value={edit} onClose={() => setEdit(null)} records={records} />
    </PageContainer>
  )
}

function blank(): Partial<Experiment> {
  return { title: '', hypothesis: '', variable: '', metric: 'views', status: 'planned', conclusion: '', variants: [{ id: uid('var'), name: 'A', description: '', recordIds: [] }, { id: uid('var'), name: 'B', description: '', recordIds: [] }] }
}

function Templates({ onPick }: { onPick: (e: Partial<Experiment>) => void }) {
  return (
    <div>
      <div className="eyebrow mb-3">Ideas to test</div>
      <div className="grid gap-3 md:grid-cols-2">
        {TEMPLATES.map((t) => (
          <button key={t.title} className="rounded-2xl border border-line bg-white p-4 text-left transition hover:border-sage" onClick={() => onPick({ ...blank(), title: t.title, variable: t.variable, hypothesis: t.hypothesis, metric: t.metric, variants: t.variants.map((n) => ({ id: uid('var'), name: n, description: '', recordIds: [] })) })}>
            <div className="text-[14px] font-medium">{t.title}</div>
            <div className="mt-1 text-[12.5px] text-muted">{t.hypothesis}</div>
          </button>
        ))}
      </div>
    </div>
  )
}

function compare(e: Experiment, records: PerformanceRecord[]) {
  const rows = e.variants.map((v) => {
    const recs = v.recordIds.map((id) => records.find((r) => r.id === id)).filter((r): r is PerformanceRecord => !!r)
    return { ...v, recs, value: recs.length ? avg(recs.map((r) => metricValue(r, e.metric))) : null }
  })
  const withData = rows.filter((r) => r.value != null)
  const best = withData.length >= 2 ? withData.reduce((a, b) => ((b.value ?? 0) > (a.value ?? 0) ? b : a)) : null
  const minN = Math.min(...rows.map((r) => r.recs.length))
  let verdict: string
  if (withData.length < 2) verdict = 'Link at least one recorded video to each variant to compare.'
  else {
    const sorted = [...withData].sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
    const lift = sorted[1].value ? ((sorted[0].value! - sorted[1].value!) / sorted[1].value!) : 0
    const strength = minN >= 3 ? (lift > 0.25 ? 'a clear difference' : lift > 0.1 ? 'a modest difference' : 'no meaningful difference') : 'an early signal only'
    verdict = `“${sorted[0].name}” leads by ${pct(lift, 0)} on ${METRIC_LABEL[e.metric].toLowerCase()} — ${strength} (smallest group: ${minN} video${minN === 1 ? '' : 's'}${minN < 3 ? '; aim for 3+ per variant' : ''}).`
  }
  return { rows, best, verdict }
}

function ExperimentCard({ e, records, onEdit }: { e: Experiment; records: PerformanceRecord[]; onEdit: () => void }) {
  const { rows, best, verdict } = useMemo(() => compare(e, records), [e, records])
  const max = Math.max(1e-9, ...rows.map((r) => r.value ?? 0))
  return (
    <Card>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-display text-[22px] leading-tight">{e.title}</h3><Badge tone={e.status === 'done' ? 'sage' : e.status === 'running' ? 'clay' : 'neutral'}>{labelize(e.status)}</Badge>{e.isDemo && <DemoBadge />}</div>
          <p className="mt-1 text-[13px] text-ink-2">{e.hypothesis}</p>
          <p className="mt-1 font-meta text-[11.5px] text-muted">Variable: {e.variable || '—'} · Metric: {METRIC_LABEL[e.metric]}{e.startDate ? ` · ${fmtDate(e.startDate)}${e.endDate ? ` – ${fmtDate(e.endDate)}` : ''}` : ''}</p>
        </div>
        <IconButton label="Edit experiment" onClick={onEdit}><Pencil /></IconButton>
        <IconButton label="Delete experiment" onClick={async () => { if (await confirmDialog({ title: `Delete “${e.title}”?`, description: 'Linked results stay in Analytics.', confirmLabel: 'Delete', tone: 'danger' })) repo.remove('experiments', e.id) }}><Trash2 /></IconButton>
      </div>
      <div className="mt-5 grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(rows.length, 4)}, minmax(0,1fr))` }}>
        {rows.map((r) => (
          <div key={r.id} className={`rounded-xl border p-3.5 ${best?.id === r.id ? 'border-sage bg-sage-light/50' : 'border-line'}`}>
            <div className="text-[13.5px] font-medium">{r.name}</div>
            {r.description && <div className="text-[12px] text-muted">{r.description}</div>}
            <div className="num mt-2 font-display text-[26px]">{r.value == null ? '—' : fmt(r.value, e.metric)}</div>
            <div className="mt-1.5 h-1.5 rounded-full bg-paper-2"><div className="h-full rounded-full bg-ink" style={{ width: `${((r.value ?? 0) / max) * 100}%` }} /></div>
            <div className="mt-2 font-meta text-[11px] text-muted">{r.recs.length} video{r.recs.length === 1 ? '' : 's'}</div>
          </div>
        ))}
      </div>
      <p className="mt-4 rounded-xl bg-paper px-3.5 py-2.5 text-[13px] text-ink-2">{verdict}</p>
      {e.conclusion && <p className="mt-3 text-[13px]"><span className="eyebrow mr-2">Conclusion</span>{e.conclusion}</p>}
    </Card>
  )
}

function ExperimentModal({ value, onClose, records }: { value: Partial<Experiment> | null; onClose: () => void; records: PerformanceRecord[] }) {
  const [v, setV] = useState<Partial<Experiment>>({})
  const [key, setKey] = useState<unknown>(null)
  if (value !== key) { setKey(value); if (value) setV(structuredClone(value)) }
  const variants = v.variants ?? []
  const setVariant = (id: string, patch: Partial<Experiment['variants'][number]>) => setV({ ...v, variants: variants.map((x) => (x.id === id ? { ...x, ...patch } : x)) })
  const save = async () => {
    if (!v.title?.trim()) return toast.error('Title is required')
    if (variants.length < 2) return toast.error('An experiment needs at least two variants')
    if (variants.some((x) => !x.name.trim())) return toast.error('Every variant needs a name')
    const data = { title: v.title.trim(), hypothesis: v.hypothesis ?? '', variable: v.variable ?? '', variants, metric: v.metric ?? 'views', status: v.status ?? 'planned', conclusion: v.conclusion ?? '', startDate: v.startDate || undefined, endDate: v.endDate || undefined }
    if (v.id) await repo.update('experiments', v.id, data)
    else await repo.create('experiments', data)
    toast.success('Experiment saved')
    onClose()
  }
  const sorted = [...records].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  return (
    <Modal open={!!value} onClose={onClose} size="lg" title={v.id ? 'Edit experiment' : 'New experiment'} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save</Button></>}>
      <div className="grid gap-4">
        <Field label="Title" required><Input value={v.title ?? ''} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
        <Field label="Hypothesis"><Textarea rows={2} value={v.hypothesis ?? ''} onChange={(e) => setV({ ...v, hypothesis: e.target.value })} placeholder="If I …, then … because …" /></Field>
        <div className="grid gap-3 md:grid-cols-4">
          <Field label="Variable"><Input value={v.variable ?? ''} onChange={(e) => setV({ ...v, variable: e.target.value })} placeholder="e.g. Hook" /></Field>
          <Field label="Metric"><Select value={v.metric ?? 'views'} onChange={(e) => setV({ ...v, metric: e.target.value as Metric })} options={METRICS.map((m) => ({ value: m, label: METRIC_LABEL[m] }))} /></Field>
          <Field label="Start"><Input type="date" value={v.startDate ?? ''} onChange={(e) => setV({ ...v, startDate: e.target.value })} /></Field>
          <Field label="Status"><Select value={v.status ?? 'planned'} onChange={(e) => setV({ ...v, status: e.target.value as Experiment['status'] })} options={['planned', 'running', 'done'].map((s) => ({ value: s, label: labelize(s) }))} /></Field>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between"><span className="eyebrow">Variants</span><Button size="xs" icon={<Plus />} onClick={() => setV({ ...v, variants: [...variants, { id: uid('var'), name: String.fromCharCode(65 + variants.length), description: '', recordIds: [] }] })} disabled={variants.length >= 4}>Variant</Button></div>
          <div className="space-y-3">
            {variants.map((x) => (
              <div key={x.id} className="rounded-xl border border-line p-3">
                <div className="flex gap-2"><Input className="w-48" value={x.name} onChange={(e) => setVariant(x.id, { name: e.target.value })} aria-label="Variant name" /><Input className="flex-1" value={x.description} onChange={(e) => setVariant(x.id, { description: e.target.value })} placeholder="What's different" aria-label="Variant description" />{variants.length > 2 && <IconButton label="Remove variant" onClick={() => setV({ ...v, variants: variants.filter((y) => y.id !== x.id) })}><X /></IconButton>}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {x.recordIds.map((id) => { const r = records.find((q) => q.id === id); return <Badge key={id} tone="neutral">{r?.title ?? 'Removed record'}<button className="ml-1" aria-label="Unlink" onClick={() => setVariant(x.id, { recordIds: x.recordIds.filter((q) => q !== id) })}><X className="size-3" /></button></Badge> })}
                  <Select className="!h-7 w-56 text-[12px]" value="" onChange={(e) => e.target.value && setVariant(x.id, { recordIds: [...x.recordIds, e.target.value] })} options={[{ value: '', label: records.length ? '+ Link recorded video' : 'No recorded results yet' }, ...sorted.filter((r) => !variants.some((y) => y.recordIds.includes(r.id))).map((r) => ({ value: r.id, label: `${r.title} · ${fmtDate(r.publishedAt, 'd MMM')}` }))]} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <Field label="Conclusion"><Textarea rows={2} value={v.conclusion ?? ''} onChange={(e) => setV({ ...v, conclusion: e.target.value })} placeholder="What did you learn? What will you do next?" /></Field>
      </div>
    </Modal>
  )
}
