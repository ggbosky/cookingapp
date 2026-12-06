import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ArrowLeft, Pencil, Plus, Printer, X } from 'lucide-react'
import { Button, Checkbox, Input, Textarea } from '@/components/ui'
import { AssetImage } from '@/components/shared/media'
import { saveSettings, useSettings, useTable } from '@/data/store'
import type { BrandKit, PerformanceRecord } from '@/data/schema'
import { engagementRate, totals } from '@/lib/analytics'
import { avg, compact, labelize, pct } from '@/lib/utils'
import { fmtDate } from '@/lib/dates'
import { toast } from '@/stores/ui'
import { t, tn, tr } from '@/i18n'

type Kit = NonNullable<BrandKit['mediaKit']>
const EMPTY: Kit = { headline: '', audience: '', rates: [], showcaseRecordIds: [], partners: '' }

export default function MediaKit() {
  const nav = useNavigate()
  const profile = useSettings('profile')
  const brand = useSettings('brand')
  const perf = useTable('performance')
  const growth = useTable('growth')
  const recipes = useTable('recipes')
  const collabs = useTable('collaborations')
  const hasReal = perf.some((p) => !p.isDemo)
  const [includeDemo, setIncludeDemo] = useState(!hasReal)
  const [editing, setEditing] = useState(false)
  const kit: Kit = { ...EMPTY, ...brand.mediaKit }
  const [draft, setDraft] = useState<Kit>(kit)

  const records = useMemo(() => perf.filter((p) => includeDemo || !p.isDemo), [perf, includeDemo])
  const g = growth.filter((x) => includeDemo || !x.isDemo).sort((a, b) => a.date.localeCompare(b.date))
  const followers = g[g.length - 1]?.followers
  const recent = records.filter((r) => Date.now() - new Date(r.publishedAt).getTime() < 90 * 864e5)
  const basis = recent.length >= 3 ? recent : records
  const tt = totals(basis)
  const showcase: PerformanceRecord[] = (kit.showcaseRecordIds.length ? kit.showcaseRecordIds.map((id) => records.find((r) => r.id === id)).filter((r): r is PerformanceRecord => !!r) : [...records].sort((a, b) => b.views - a.views)).slice(0, 3)
  const usesDemo = basis.some((r) => r.isDemo) || g.some((x) => x.isDemo)
  const partners = kit.partners || [...new Set(collabs.filter((c) => (c.status === 'delivered' || c.status === 'paid') && (includeDemo || !c.isDemo)).map((c) => c.brand))].join(' · ')
  const handle = profile.instagram ? '@' + profile.instagram.replace(/^@/, '') : ''

  const save = async () => {
    await saveSettings('brand', { mediaKit: { ...draft, rates: draft.rates.filter((r) => r.label.trim()) } })
    setEditing(false)
    toast.success(t('Media kit saved'))
  }
  const k = editing ? draft : kit

  return (
    <div className="min-h-screen bg-paper-2 print:bg-white">
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-line bg-paper/90 px-4 py-3 sm:px-6 backdrop-blur">
        <Button variant="ghost" icon={<ArrowLeft />} onClick={() => nav('/collaborations')}>{t('Collaborations')}</Button>
        <span className="font-display text-[20px]">{t('Media kit')}</span>
        <div className="ml-auto flex items-center gap-3">
          {perf.some((p) => p.isDemo) && <Checkbox checked={includeDemo} onChange={setIncludeDemo} label={t('Include demo data')} />}
          {editing ? <><Button variant="ghost" onClick={() => { setDraft(kit); setEditing(false) }}>{t('Cancel')}</Button><Button variant="primary" onClick={save}>{t('Save')}</Button></> : <Button icon={<Pencil />} onClick={() => { setDraft(kit); setEditing(true) }}>{t('Edit text')}</Button>}
          <Button variant="primary" icon={<Printer />} onClick={() => window.print()} disabled={editing}>{t('Print / Save as PDF')}</Button>
        </div>
      </div>
      {usesDemo && <p className="no-print mx-4 mt-4 max-w-[860px] sm:mx-auto rounded-xl bg-honey-light px-4 py-2.5 text-[13px] text-ink-2">{tr('These numbers include {demo}. Untick “Include demo data” before sending this to a brand.', { demo: <b>{t('demo sample data')}</b> })}</p>}
      {!profile.name && <p className="no-print mx-4 mt-4 max-w-[860px] sm:mx-auto rounded-xl bg-white px-4 py-2.5 text-[13px] text-muted">{t('Add your name, handle, bio and contact email in Settings → Profile.')}</p>}
      <article className="mx-auto my-4 max-w-[860px] bg-white p-6 sm:my-8 sm:p-14 shadow-[0_1px_2px_rgba(40,39,32,.06),0_12px_40px_rgba(40,39,32,.06)] print:my-0 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex flex-col items-start gap-5 border-b border-line pb-8 sm:flex-row sm:gap-8 sm:pb-10">
          {profile.avatarAssetId && <AssetImage assetId={profile.avatarAssetId} className="size-20 shrink-0 rounded-full sm:size-28" alt={profile.name} />}
          <div className="flex-1">
            <div className="eyebrow mb-2">{t('Media kit · {0}', { '0': fmtDate(new Date(), 'MMMM yyyy') })}</div>
            <h1 className="font-display text-[40px] leading-[0.95] sm:text-[56px]">{profile.name || t('Your name')}</h1>
            <div className="mt-2 font-meta text-[13px] text-muted">{[handle, profile.location, profile.contactEmail].filter(Boolean).join('  ·  ')}</div>
            {editing ? <Input className="mt-4" value={k.headline} onChange={(e) => setDraft({ ...draft, headline: e.target.value })} placeholder={t('One line about what you create')} /> : (k.headline || profile.bio) && <p className="mt-4 font-display text-[22px] leading-snug text-ink-2">{k.headline || profile.bio}</p>}
          </div>
        </header>
        <section className="grid grid-cols-2 gap-6 border-b border-line py-8 sm:grid-cols-4 sm:py-10">
          {[
            [t('Followers'), followers != null ? compact(followers) : '—'],
            [t('Avg views / reel'), basis.length ? compact(tt.views / basis.length) : '—'],
            [t('Avg engagement'), basis.length ? pct(avg(basis.map(engagementRate))) : '—'],
            [t('Avg saves / reel'), basis.length ? compact(tt.saves / basis.length) : '—'],
          ].map(([l, v]) => <div key={l}><div className="num font-display text-[32px] leading-none sm:text-[40px]">{v}</div><div className="mt-2 eyebrow">{l}</div></div>)}
          <p className="col-span-2 font-meta sm:col-span-4 text-[11px] text-faint">{basis === recent ? tn(basis.length, 'Based on {n} reel from the last 90 days', 'Based on {n} reels from the last 90 days') : tn(basis.length, 'Based on {n} recorded reel', 'Based on {n} recorded reels')} · {t('figures copied from Instagram Insights')}{usesDemo ? ' · ' + t('INCLUDES DEMO DATA') : ''}</p>
        </section>
        <section className="grid gap-8 border-b border-line py-8 sm:grid-cols-2 sm:gap-10 sm:py-10">
          <div>
            <div className="eyebrow mb-3">{t('What I make')}</div>
            <p className="text-[14px] text-ink-2">{profile.contentCategories.map(labelize).join(', ') || '—'}</p>
            <p className="mt-2 text-[13px] text-muted">{profile.bio}</p>
          </div>
          <div>
            <div className="eyebrow mb-3">{t('Audience')}</div>
            {editing ? <Textarea rows={3} value={k.audience} onChange={(e) => setDraft({ ...draft, audience: e.target.value })} placeholder={t('e.g. 78% women, 25–34, mostly Czechia & Slovakia (from Instagram Insights)')} /> : <p className="text-[14px] text-ink-2">{k.audience || profile.audience || <span className="text-muted">{t('Add audience details from Instagram Insights.')}</span>}</p>}
          </div>
        </section>
        {editing && records.length > 0 && (
          <section className="border-b border-line py-6">
            <div className="eyebrow mb-2">{t('Reels to feature (up to 3 · none selected = top by views)')}</div>
            <div className="flex flex-wrap gap-1.5">
              {[...records].sort((a, b) => b.views - a.views).map((r) => {
                const on = draft.showcaseRecordIds.includes(r.id)
                return <button key={r.id} onClick={() => setDraft({ ...draft, showcaseRecordIds: on ? draft.showcaseRecordIds.filter((x) => x !== r.id) : [...draft.showcaseRecordIds, r.id].slice(-3) })} className={`rounded-full border px-3 py-1 text-[12px] ${on ? 'border-ink bg-ink text-white' : 'border-line hover:border-line-strong'}`}>{r.title}</button>
              })}
            </div>
          </section>
        )}
        {showcase.length > 0 && (
          <section className="border-b border-line py-10">
            <div className="eyebrow mb-4">{t('Top reels')}</div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5">
              {showcase.map((r) => {
                const recipe = recipes.find((x) => x.id === r.recipeId)
                return (
                  <div key={r.id}>
                    <AssetImage assetId={recipe?.coverAssetId} label={r.title} className="aspect-[4/5] rounded-lg" alt={r.title} />
                    <div className="mt-2 text-[14px] font-medium">{r.title}</div>
                    <div className="num font-meta text-[11.5px] text-muted">{t('{views} views · {saves} saves · {0}', { views: compact(r.views), saves: compact(r.saves), '0': pct(engagementRate(r)) })}</div>
                  </div>
                )
              })}
            </div>
          </section>
        )}
        <section className="grid gap-8 py-8 sm:grid-cols-2 sm:gap-10 sm:py-10">
          <div>
            <div className="eyebrow mb-3">{t('Rates')}</div>
            {editing ? (
              <div className="space-y-2">
                {draft.rates.map((r, i) => (
                  <div key={i} className="flex gap-2"><Input value={r.label} onChange={(e) => setDraft({ ...draft, rates: draft.rates.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} placeholder={t('1 Reel + 3 Stories')} /><Input className="w-36" value={r.price} onChange={(e) => setDraft({ ...draft, rates: draft.rates.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)) })} placeholder={t('from 15 000 Kč')} /><button aria-label={t('Remove rate')} onClick={() => setDraft({ ...draft, rates: draft.rates.filter((_, j) => j !== i) })}><X className="size-4 text-muted" /></button></div>
                ))}
                <Button size="xs" icon={<Plus />} onClick={() => setDraft({ ...draft, rates: [...draft.rates, { label: '', price: '' }] })}>{t('Rate')}</Button>
              </div>
            ) : k.rates.length ? (
              <ul className="divide-y divide-line text-[14px]">{k.rates.map((r, i) => <li key={i} className="flex justify-between py-2"><span>{r.label}</span><span className="num font-medium">{r.price}</span></li>)}</ul>
            ) : <p className="text-[13px] text-muted">{t('On request.')}</p>}
          </div>
          <div>
            <div className="eyebrow mb-3">{t('Worked with')}</div>
            {editing ? <Textarea rows={2} value={draft.partners} onChange={(e) => setDraft({ ...draft, partners: e.target.value })} placeholder={t('Leave empty to list delivered collaborations automatically')} /> : <p className="text-[14px] text-ink-2">{partners || <span className="text-muted">—</span>}</p>}
            {profile.contactEmail && <><div className="eyebrow mt-8 mb-2">{t('Contact')}</div><p className="text-[14px]">{profile.contactEmail}</p></>}
          </div>
        </section>
        <footer className="flex items-center gap-2 border-t border-line pt-6">
          {brand.colors.map((c) => <span key={c.hex} className="size-5 rounded-full border border-line" style={{ background: c.hex }} title={c.name} />)}
          <span className="ml-auto font-meta text-[11px] text-faint">{handle}</span>
        </footer>
      </article>
    </div>
  )
}
