import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Award, Info, Pencil, Plus, Target, Trash2, TrendingUp } from 'lucide-react'
import { Badge, Button, Card, Checkbox, EmptyState, Field, IconButton, Input, Modal, NumberInput, PageContainer, PageHeader, Progress, Section, Select, Stat, Tabs, Textarea } from '@/components/ui'
import { DemoBadge } from '@/components/shared/badges'
import { repo, useTable } from '@/data/store'
import { GOAL_METRICS, HOOK_TYPES, PLATFORMS, RECIPE_CATEGORIES, type Goal, type PerformanceRecord } from '@/data/schema'
import { breakdown, byMonth, computeInsights, engagementRate, lengthBucket, totals } from '@/lib/analytics'
import { compact, formatNumber, labelize, pct, avg } from '@/lib/utils'
import { fmtDate, todayISO } from '@/lib/dates'
import { confirmDialog, toast } from '@/stores/ui'
import { t, tr } from '@/i18n'

type Tab = 'overview' | 'records' | 'growth'

const axis = { fontSize: 11, fill: '#827F75', fontFamily: 'Manrope Variable' }

export default function Analytics() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) ?? 'overview'
  const all = useTable('performance')
  const growth = useTable('growth')
  const [includeDemo, setIncludeDemo] = useState(true)
  const [edit, setEdit] = useState<Partial<PerformanceRecord> | null>(null)
  const hasDemo = all.some((r) => r.isDemo)
  const hasReal = all.some((r) => !r.isDemo)
  const records = useMemo(() => all.filter((r) => includeDemo || !r.isDemo), [all, includeDemo])
  const g = useMemo(() => growth.filter((r) => includeDemo || !r.isDemo), [growth, includeDemo])

  useEffect(() => {
    if (params.get('new') === '1') {
      setEdit({ reelId: params.get('reel') ?? undefined, platform: 'instagram', publishedAt: todayISO() })
      const n = new URLSearchParams(params)
      n.delete('new'); n.delete('reel')
      setParams(n, { replace: true })
    }
  }, [params])

  return (
    <PageContainer wide>
      <PageHeader eyebrow={t('Grow')} title={t('Analytics')} description={t('Your results, entered from Instagram Insights. Cookflow has no Instagram connection — every number here is one you recorded.')} actions={<Button variant="primary" icon={<Plus />} onClick={() => setEdit({ platform: 'instagram', publishedAt: todayISO() })}>{t('Log results')}</Button>} />
      {hasDemo && (
        <Card className="mb-6 flex flex-wrap items-center gap-3 !py-3">
          <DemoBadge />
          <span className="text-[13px] text-ink-2">{tr('Some records are {sample} and not your real results.', { sample: <b>{t('sample data')}</b> })}</span>
          <Checkbox className="ml-auto" checked={includeDemo} onChange={setIncludeDemo} label={t('Include demo data')} />
        </Card>
      )}
      <Tabs className="mb-7" value={tab} onChange={(v) => setParams(v === 'overview' ? {} : { tab: v }, { replace: true })} tabs={[{ value: 'overview', label: t('Overview') }, { value: 'records', label: t('Records'), count: records.length }, { value: 'growth', label: t('Growth & goals') }]} />
      {tab === 'overview' && <Overview records={records} growth={g} onAdd={() => setEdit({ platform: 'instagram', publishedAt: todayISO() })} demoOnly={hasDemo && !hasReal && includeDemo} />}
      {tab === 'records' && <Records records={records} onEdit={setEdit} />}
      {tab === 'growth' && <Growth includeDemo={includeDemo} />}
      <RecordModal value={edit} onClose={() => setEdit(null)} />
    </PageContainer>
  )
}

function Overview({ records, growth, onAdd, demoOnly }: { records: PerformanceRecord[]; growth: ReturnType<typeof useTable<'growth'>>; onAdd: () => void; demoOnly: boolean }) {
  const tt = totals(records)
  const months = byMonth(records)
  const { insights, missing } = computeInsights(records, growth)
  const cats = breakdown(records, (r) => r.category)
  const hooks = breakdown(records, (r) => r.hookType)
  const lens = breakdown(records, (r) => (r.videoLengthSec ? lengthBucket(r.videoLengthSec) : undefined))
  const top = [...records].sort((a, b) => b.views - a.views).slice(0, 5)
  const topSaves = [...records].sort((a, b) => b.saves / Math.max(1, b.views) - a.saves / Math.max(1, a.views)).slice(0, 5)
  if (records.length === 0) return <EmptyState icon={<TrendingUp />} title={t('No results recorded yet')} description={t('After a reel has been live for a few days, copy views, reach, likes, comments, saves, shares and watch time from Instagram Insights.')} action={<Button variant="primary" icon={<Plus />} onClick={onAdd}>{t('Log first results')}</Button>} />
  return (
    <div className="space-y-8">
      {demoOnly && <p className="flex items-center gap-1.5 text-[12.5px] text-muted"><Info className="size-3.5" />{t('You are looking at demo data only.')}</p>}
      <div className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-6">
        <Stat label={t('Videos')} value={tt.count} />
        <Stat label={t('Views')} value={compact(tt.views)} />
        <Stat label={t('Saves')} value={compact(tt.saves)} />
        <Stat label={t('Shares')} value={compact(tt.shares)} />
        <Stat label={t('Engagement')} value={pct(tt.engagement)} sub={t('avg per video')} />
        <Stat label={t('Followers')} value={`+${compact(tt.followers)}`} sub={t('from recorded videos')} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="eyebrow mb-4">{t('Views per month')}</div>
          <div className="h-[220px]">
            <ResponsiveContainer>
              <AreaChart data={months} margin={{ left: -12, right: 8, top: 4 }}>
                <defs><linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#78836A" stopOpacity={0.35} /><stop offset="100%" stopColor="#78836A" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="#E5E1D8" vertical={false} />
                <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
                <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => compact(v)} />
                <Tooltip formatter={(v) => formatNumber(Number(v))} contentStyle={{ borderRadius: 12, border: '1px solid #E5E1D8', fontSize: 12 }} />
                <Area type="monotone" dataKey="views" name={t('Views')} stroke="#5F6A53" strokeWidth={2} fill="url(#gv)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <div className="eyebrow mb-4">{t('Engagement rate per month')}</div>
          <div className="h-[220px]">
            <ResponsiveContainer>
              <BarChart data={months} margin={{ left: -12, right: 8, top: 4 }}>
                <CartesianGrid stroke="#E5E1D8" vertical={false} />
                <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
                <YAxis tick={axis} axisLine={false} tickLine={false} unit="%" />
                <Tooltip formatter={(v) => `${v}%`} contentStyle={{ borderRadius: 12, border: '1px solid #E5E1D8', fontSize: 12 }} />
                <Bar dataKey="engagementPct" name={t('Engagement')} fill="#B0705A" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Section title={t('Observations')} description={t('Rule-based, from your records only. Each shows how much data it rests on.')}>
          <div className="space-y-2.5">
            {insights.map((i) => (
              <Card key={i.id} className="flex gap-3">
                <TrendingUp className="mt-0.5 size-4 shrink-0 text-sage" />
                <div className="flex-1"><p className="text-[13.5px] text-ink-2">{i.text}</p><p className="mt-1 font-meta text-[11px] text-muted">{t('Based on {basis} · confidence: {confidence}', { basis: i.basis, confidence: i.confidence })}</p></div>
              </Card>
            ))}
            {missing.map((m, k) => <p key={k} className="flex gap-2 text-[12.5px] text-muted"><Info className="mt-0.5 size-3.5 shrink-0" />{m}</p>)}
          </div>
        </Section>
        <Section title={t('Best performers')}>
          <Card padded={false}>
            <div className="border-b border-line px-4 py-2 eyebrow">{t('By views')}</div>
            <ol className="divide-y divide-line">{top.map((r, i) => <li key={r.id} className="flex items-center gap-3 px-4 py-2 text-[13px]"><span className="font-display text-[20px] text-sage">{i + 1}</span><span className="flex-1 truncate">{r.title}</span>{r.isDemo && <DemoBadge />}<span className="num font-semibold">{compact(r.views)}</span></li>)}</ol>
            <div className="border-y border-line px-4 py-2 eyebrow">{t('By save rate')}</div>
            <ol className="divide-y divide-line">{topSaves.map((r, i) => <li key={r.id} className="flex items-center gap-3 px-4 py-2 text-[13px]"><span className="font-display text-[20px] text-sage">{i + 1}</span><span className="flex-1 truncate">{r.title}</span><span className="num font-semibold">{pct(r.saves / Math.max(1, r.views))}</span></li>)}</ol>
          </Card>
        </Section>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <BreakdownCard title={t('By category')} rows={cats} />
        <BreakdownCard title={t('By hook type')} rows={hooks} />
        <BreakdownCard title={t('By video length')} rows={lens} />
      </div>
    </div>
  )
}

function BreakdownCard({ title, rows }: { title: string; rows: ReturnType<typeof breakdown> }) {
  const max = Math.max(1, ...rows.map((r) => r.avgViews))
  return (
    <Card>
      <div className="eyebrow mb-3">{title}</div>
      {rows.length === 0 ? <p className="text-[12.5px] text-muted">{t('Not enough tagged records.')}</p> : (
        <ul className="space-y-2.5">
          {rows.map((r) => (
            <li key={r.key}>
              <div className="mb-1 flex justify-between text-[12.5px]"><span>{labelize(r.key)} <span className="text-muted">· {r.n}</span></span><span className="num font-meta">{t('{avgViews} avg · {engagement}', { avgViews: compact(r.avgViews), engagement: pct(r.engagement) })}</span></div>
              <Progress value={(r.avgViews / max) * 100} height={5} tone="ink" />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 font-meta text-[10.5px] text-faint">{t('Groups with 1 video are not conclusive.')}</p>
    </Card>
  )
}

function Records({ records, onEdit }: { records: PerformanceRecord[]; onEdit: (r: PerformanceRecord) => void }) {
  if (records.length === 0) return <EmptyState title={t('No records')} />
  const sorted = [...records].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  return (
    <Card padded={false} className="overflow-x-auto">
      <table className="w-full min-w-[900px] text-[13px]">
        <thead className="border-b border-line font-meta text-[11px] tracking-wide text-muted uppercase"><tr>{[t('Video'), t('Published'), t('Views'), t('Reach'), t('Likes'), t('Comments'), t('Saves'), t('Shares'), t('Followers'), t('Watch'), t('Eng.'), ''].map((h) => <th key={h} className="p-3 text-right first:pl-4 first:text-left">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">
          {sorted.map((r) => (
            <tr key={r.id} className="hover:bg-paper/60">
              <td className="p-3 pl-4"><div className="flex items-center gap-2"><span className="max-w-[220px] truncate font-medium">{r.title}</span>{r.isDemo && <DemoBadge />}</div><div className="font-meta text-[11px] text-muted">{[r.category && labelize(r.category), r.hookType && t('{type} hook', { type: labelize(r.hookType) }), r.videoLengthSec && `${r.videoLengthSec}s`].filter(Boolean).join(' · ')}</div></td>
              <td className="p-3 text-right text-muted">{fmtDate(r.publishedAt, 'd MMM yy')}</td>
              {[r.views, r.reach, r.likes, r.comments, r.saves, r.shares, r.followersGained].map((v, i) => <td key={i} className="num p-3 text-right">{formatNumber(v)}</td>)}
              <td className="num p-3 text-right">{r.avgWatchTimeSec ? `${r.avgWatchTimeSec} s` : '—'}</td>
              <td className="num p-3 text-right">{pct(engagementRate(r))}</td>
              <td className="p-3 text-right"><div className="flex justify-end gap-0.5"><IconButton size="xs" label={t('Edit')} onClick={() => onEdit(r)}><Pencil /></IconButton><IconButton size="xs" label={t('Delete')} onClick={async () => { if (await confirmDialog({ title: t('Delete results for “{title}”?', { title: r.title }), confirmLabel: t('Delete'), tone: 'danger' })) repo.remove('performance', r.id) }}><Trash2 /></IconButton></div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

function RecordModal({ value, onClose }: { value: Partial<PerformanceRecord> | null; onClose: () => void }) {
  const reels = useTable('reels')
  const recipes = useTable('recipes')
  const [v, setV] = useState<Partial<PerformanceRecord>>({})
  useEffect(() => {
    if (!value) return
    const reel = reels.find((r) => r.id === value.reelId)
    const recipe = recipes.find((r) => r.id === (value.recipeId ?? reel?.recipeId))
    setV({ ...value, title: value.title ?? reel?.title ?? '', recipeId: value.recipeId ?? reel?.recipeId, videoLengthSec: value.videoLengthSec ?? reel?.settings.targetLengthSec, hookType: value.hookType ?? reel?.settings.hookStyle, category: value.category ?? recipe?.categories[0], publishedAt: value.publishedAt ?? reel?.publishDate ?? todayISO() })
  }, [value])
  const n = (k: keyof PerformanceRecord) => ({ value: (v[k] as number | undefined) ?? null, onChange: (x: number | null) => setV({ ...v, [k]: x ?? undefined }), min: 0 })
  const save = async () => {
    if (!v.title?.trim()) return toast.error(t('Title is required'))
    if (!v.publishedAt) return toast.error(t('Publish date is required'))
    if (v.views == null) return toast.error(t('Enter at least the number of views'))
    const data = { title: v.title.trim(), reelId: v.reelId, recipeId: v.recipeId, url: v.url, platform: v.platform ?? 'instagram', publishedAt: v.publishedAt, views: v.views ?? 0, reach: v.reach ?? v.views ?? 0, likes: v.likes ?? 0, comments: v.comments ?? 0, saves: v.saves ?? 0, shares: v.shares ?? 0, followersGained: v.followersGained ?? 0, avgWatchTimeSec: v.avgWatchTimeSec ?? 0, videoLengthSec: v.videoLengthSec ?? 0, hookType: v.hookType, category: v.category, coverStyle: v.coverStyle, notes: v.notes ?? '' }
    if (v.id) await repo.update('performance', v.id, data)
    else await repo.create('performance', data)
    toast.success(t('Results saved'))
    onClose()
  }
  return (
    <Modal open={!!value} onClose={onClose} size="lg" eyebrow={t('Manual entry')} title={v.id ? t('Edit results') : t('Log results')} description={t('Copy the numbers from Instagram → Reel → View insights.')} footer={<><Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button><Button variant="primary" onClick={save}>{t('Save')}</Button></>}>
      <div className="grid gap-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Field label={t('Reel')}><Select value={v.reelId ?? ''} onChange={(e) => { const r = reels.find((x) => x.id === e.target.value); setV({ ...v, reelId: e.target.value || undefined, title: v.title || r?.title, recipeId: r?.recipeId ?? v.recipeId }) }} options={[{ value: '', label: t('Not linked') }, ...reels.map((r) => ({ value: r.id, label: r.title }))]} /></Field>
          <Field label={t('Title')} required><Input value={v.title ?? ''} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
          <Field label={t('Published')} required><Input type="date" value={v.publishedAt ?? ''} onChange={(e) => setV({ ...v, publishedAt: e.target.value })} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label={t('Views')} required><NumberInput {...n('views')} /></Field>
          <Field label={t('Reach')}><NumberInput {...n('reach')} /></Field>
          <Field label={t('Likes')}><NumberInput {...n('likes')} /></Field>
          <Field label={t('Comments')}><NumberInput {...n('comments')} /></Field>
          <Field label={t('Saves')}><NumberInput {...n('saves')} /></Field>
          <Field label={t('Shares')}><NumberInput {...n('shares')} /></Field>
          <Field label={t('New followers')}><NumberInput {...n('followersGained')} /></Field>
          <Field label={t('Avg watch time')}><NumberInput {...n('avgWatchTimeSec')} suffix="s" step={0.1} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label={t('Video length')}><NumberInput {...n('videoLengthSec')} suffix="s" /></Field>
          <Field label={t('Hook type')}><Select value={v.hookType ?? ''} onChange={(e) => setV({ ...v, hookType: (e.target.value || undefined) as PerformanceRecord['hookType'] })} options={[{ value: '', label: '—' }, ...HOOK_TYPES.map((h) => ({ value: h, label: labelize(h) }))]} /></Field>
          <Field label={t('Category')}><Select value={v.category ?? ''} onChange={(e) => setV({ ...v, category: (e.target.value || undefined) as PerformanceRecord['category'] })} options={[{ value: '', label: '—' }, ...RECIPE_CATEGORIES.map((h) => ({ value: h, label: labelize(h) }))]} /></Field>
          <Field label={t('Platform')}><Select value={v.platform ?? 'instagram'} onChange={(e) => setV({ ...v, platform: e.target.value as PerformanceRecord['platform'] })} options={PLATFORMS.map((p) => ({ value: p, label: labelize(p) }))} /></Field>
        </div>
        <Field label={t('Notes')}><Textarea rows={2} value={v.notes ?? ''} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder={t('What do you think made the difference?')} /></Field>
      </div>
    </Modal>
  )
}

function Growth({ includeDemo }: { includeDemo: boolean }) {
  const growth = useTable('growth').filter((g) => includeDemo || !g.isDemo).sort((a, b) => a.date.localeCompare(b.date))
  const goals = useTable('goals')
  const perf = useTable('performance').filter((p) => includeDemo || !p.isDemo)
  const reels = useTable('reels')
  const [snap, setSnap] = useState<{ date: string; followers: number | null }>({ date: todayISO(), followers: null })
  const [goal, setGoal] = useState<Partial<Goal> | null>(null)
  const latest = growth[growth.length - 1]
  const month = todayISO().slice(0, 7)
  const monthPerf = perf.filter((p) => p.publishedAt.startsWith(month))
  const current = (g: Goal) => {
    switch (g.metric) {
      case 'followers': return latest?.followers ?? 0
      case 'monthly_views': return monthPerf.reduce((a, p) => a + p.views, 0)
      case 'monthly_saves': return monthPerf.reduce((a, p) => a + p.saves, 0)
      case 'monthly_reels': return reels.filter((r) => r.status === 'published' && r.publishDate?.startsWith(month)).length
      case 'avg_engagement': return avg(monthPerf.map(engagementRate)) * 100
    }
  }
  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
        <Card>
          <div className="mb-4 flex items-center justify-between"><span className="eyebrow">{t('Followers')}</span>{latest && <span className="num font-display text-[28px]">{formatNumber(latest.followers)}</span>}</div>
          {growth.length < 2 ? <p className="text-[13px] text-muted">{t('Log your follower count regularly (e.g. every Monday) to see growth.')}</p> : (
            <div className="h-[240px]">
              <ResponsiveContainer>
                <AreaChart data={growth.map((g) => ({ ...g, label: fmtDate(g.date, 'd MMM') }))} margin={{ left: -6, right: 8, top: 4 }}>
                  <defs><linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#282720" stopOpacity={0.18} /><stop offset="100%" stopColor="#282720" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid stroke="#E5E1D8" vertical={false} />
                  <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
                  <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => compact(v)} domain={['dataMin - 200', 'auto']} />
                  <Tooltip formatter={(v) => formatNumber(Number(v))} contentStyle={{ borderRadius: 12, border: '1px solid #E5E1D8', fontSize: 12 }} />
                  <Area type="monotone" dataKey="followers" name={t('Followers')} stroke="#282720" strokeWidth={2} fill="url(#gf)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-4">
            <Field label={t('Date')}><Input type="date" value={snap.date} onChange={(e) => setSnap({ ...snap, date: e.target.value })} /></Field>
            <Field label={t('Followers')}><NumberInput value={snap.followers} onChange={(f) => setSnap({ ...snap, followers: f })} min={0} /></Field>
            <Button onClick={async () => { if (snap.followers == null || !snap.date) return toast.error(t('Enter date and follower count')); await repo.create('growth', { date: snap.date, followers: snap.followers }); setSnap({ date: todayISO(), followers: null }); toast.success(t('Snapshot saved')) }}>{t('Add snapshot')}</Button>
          </div>
          {growth.length > 0 && (
            <ul className="mt-4 divide-y divide-line text-[12.5px]">
              {[...growth].reverse().slice(0, 6).map((g) => <li key={g.id} className="flex items-center gap-2 py-1.5"><span className="w-28 text-muted">{fmtDate(g.date)}</span><span className="num flex-1">{formatNumber(g.followers)}</span>{g.isDemo && <DemoBadge />}<IconButton size="xs" label={t('Delete snapshot')} onClick={() => repo.remove('growth', g.id)}><Trash2 /></IconButton></li>)}
            </ul>
          )}
        </Card>
      </div>
      <Section title={t('Goals')} actions={<Button size="xs" icon={<Plus />} onClick={() => setGoal({ metric: 'followers' })}>{t('Goal')}</Button>}>
        <div className="space-y-3">
          {goals.length === 0 && <Card className="text-[13px] text-muted"><Target className="mb-2 size-4" />{t('Set a goal — followers, monthly reels, views, saves or engagement.')}</Card>}
          {goals.map((g) => {
            const cur = current(g)
            const p = Math.min(100, (cur / Math.max(1, g.target)) * 100)
            return (
              <Card key={g.id}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1"><div className="text-[14px] font-medium">{g.title}</div><div className="font-meta text-[11.5px] text-muted">{labelize(g.metric)}{g.deadline ? ' · ' + t('by {date}', { date: fmtDate(g.deadline) }) : ''}</div></div>
                  {g.isDemo && <DemoBadge />}
                  {p >= 100 && <Badge tone="sage" icon={<Award />}>{t('Reached')}</Badge>}
                  <IconButton size="xs" label={t('Edit goal')} onClick={() => setGoal(g)}><Pencil /></IconButton>
                </div>
                <Progress className="mt-3" value={p} />
                <div className="num mt-1.5 font-meta text-[12px] text-muted">{g.metric === 'avg_engagement' ? `${cur.toFixed(1)}% / ${g.target}%` : `${formatNumber(Math.round(cur))} / ${formatNumber(g.target)}`}</div>
              </Card>
            )
          })}
        </div>
      </Section>
      <Modal open={!!goal} onClose={() => setGoal(null)} title={goal?.id ? t('Edit goal') : t('New goal')} size="sm" footer={<div className="flex w-full justify-between">{goal?.id ? <Button variant="ghost" icon={<Trash2 />} onClick={async () => { await repo.remove('goals', goal.id!); setGoal(null) }}>{t('Delete')}</Button> : <span />}<div className="flex gap-2"><Button variant="ghost" onClick={() => setGoal(null)}>{t('Cancel')}</Button><Button variant="primary" onClick={async () => { if (!goal?.title?.trim() || !goal.target) return toast.error(t('Title and target are required')); const d = { title: goal.title.trim(), metric: goal.metric ?? 'followers', target: goal.target, deadline: goal.deadline || undefined }; if (goal.id) await repo.update('goals', goal.id, d); else await repo.create('goals', d); setGoal(null) }}>{t('Save')}</Button></div></div>}>
        {goal && (
          <div className="grid gap-4">
            <Field label={t('Title')} required><Input autoFocus value={goal.title ?? ''} onChange={(e) => setGoal({ ...goal, title: e.target.value })} placeholder={t('e.g. 10k followers by summer')} /></Field>
            <Field label={t('Metric')}><Select value={goal.metric} onChange={(e) => setGoal({ ...goal, metric: e.target.value as Goal['metric'] })} options={GOAL_METRICS.map((m) => ({ value: m, label: labelize(m) }))} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('Target')} required><NumberInput value={goal.target ?? null} onChange={(tt) => setGoal({ ...goal, target: tt ?? undefined })} min={0} /></Field>
              <Field label={t('Deadline')}><Input type="date" value={goal.deadline ?? ''} onChange={(e) => setGoal({ ...goal, deadline: e.target.value })} /></Field>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
