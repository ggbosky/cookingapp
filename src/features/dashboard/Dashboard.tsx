import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRight, Bell, BookOpen, Download, Camera, CalendarDays, Clapperboard, Lightbulb, Plus, Search, ShoppingBasket, Sparkles, TrendingUp, Video } from 'lucide-react'
import { Badge, Button, Card, PageContainer, Section, EmptyState, Kbd } from '@/components/ui'
import { DemoBadge } from '@/components/shared/badges'
import { RecipeCover } from '@/components/shared/pickers'
import { useSettings, useTable } from '@/data/store'
import { useNotifications } from '@/data/notifications'
import { greeting, relDay, todayISO, fmtDate, daysUntil } from '@/lib/dates'
import { compact, labelize, pct, cn } from '@/lib/utils'
import { engagementRate, totals } from '@/lib/analytics'
import { setupChanges, shotlistStats, sortFilming } from '@/lib/filming'
import { useUI } from '@/stores/ui'
import { useDesktopBuild } from '@/lib/desktop'
import type { ReelProject } from '@/data/schema'
import { STATUS_TONE } from '@/features/reels/status'
import { t, tn, tr } from '@/i18n'

export default function Dashboard() {
  const nav = useNavigate()
  const profile = useSettings('profile')
  const reels = useTable('reels')
  const recipes = useTable('recipes')
  const shots = useTable('shots')
  const perf = useTable('performance')
  const shopping = useTable('shopping')
  const events = useTable('events')
  const notifications = useNotifications()
  const setPalette = useUI((s) => s.setPalette)
  const [now] = useState(() => new Date())
  const today = todayISO()

  const filmingToday = reels.filter((r) => r.filmingDate === today && r.status !== 'published')
  const nextFilming = reels.filter((r) => r.filmingDate && r.filmingDate >= today && r.status !== 'published').sort((a, b) => a.filmingDate!.localeCompare(b.filmingDate!))[0]
  const toEdit = reels.filter((r) => r.status === 'editing' || r.status === 'review')
  const toPublish = reels.filter((r) => r.publishDate && r.status !== 'published' && daysUntil(r.publishDate) <= 7 && daysUntil(r.publishDate) >= 0).sort((a, b) => a.publishDate!.localeCompare(b.publishDate!))
  const openShopping = shopping.filter((s) => !s.checked)
  const todaysEvents = events.filter((e) => e.date === today && !e.done)

  const last30 = useMemo(() => {
    const cutoff = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)
    return perf.filter((p) => p.publishedAt >= cutoff)
  }, [perf])
  const tt = totals(last30)
  const perfIsDemo = last30.length > 0 && last30.every((p) => p.isDemo)

  const recs = useMemo(() => {
    const out: Array<{ text: string; to: string; cta: string }> = []
    const unfilmed = recipes.filter((r) => (r.status === 'ready' || r.status === 'testing') && !reels.some((x) => x.recipeId === r.id))
    if (unfilmed.length) out.push({ text: tn(unfilmed.length, '{n} ready recipe has no Reel yet — “{title}” is a good next one.', '{n} ready recipes have no Reel yet — “{title}” is a good next one.', { title: unfilmed[0].title }), to: `/recipes/${unfilmed[0].id}`, cta: t('Plan a Reel') })
    const retakes = shots.filter((s) => s.status === 'retake')
    if (retakes.length) out.push({ text: tn(retakes.length, '{n} shot is marked for retake. Batch them with your next filming session.', '{n} shots are marked for retake. Batch them with your next filming session.'), to: `/reels/${retakes[0].reelId}?tab=shotlist`, cta: t('Review shots') })
    if (filmingToday.length === 0 && nextFilming) {
      const own = shots.filter((s) => s.reelId === nextFilming.id)
      const st = shotlistStats(own)
      const changes = setupChanges(sortFilming(own))
      out.push({ text: t('Next filming: {title} ({day}).', { title: nextFilming.title, day: relDay(nextFilming.filmingDate) }) + ' ' + tn(st.total, 'Shotlist has {n} shot.', 'Shotlist has {n} shots.') + (changes ? ' ' + tn(changes, '{n} setup change in filming order.', '{n} setup changes in filming order.') : ''), to: `/reels/${nextFilming.id}?tab=shotlist`, cta: t('Prepare') })
    }
    if (perf.length >= 4) {
      const byHook: Record<string, number[]> = {}
      perf.forEach((p) => p.hookType && (byHook[p.hookType] ||= []).push(p.saves / Math.max(1, p.reach)))
      const best = Object.entries(byHook).filter(([, v]) => v.length >= 2).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length] as const).sort((a, b) => b[1] - a[1])[0]
      if (best) out.push({ text: t('In your records, “{hook}” hooks have the highest save rate ({rate}). Worth trying on your next Reel.', { hook: labelize(best[0]), rate: pct(best[1]) }), to: '/analytics', cta: t('See analytics') })
    }
    if (!reels.some((r) => r.status !== 'published' && r.publishDate && daysUntil(r.publishDate) >= 0 && daysUntil(r.publishDate) <= 7)) out.push({ text: t('Nothing is scheduled to publish in the next 7 days.'), to: '/planner', cta: t('Open planner') })
    return out.slice(0, 4)
  }, [recipes, reels, shots, perf, filmingToday.length, nextFilming])

  const recent = useMemo(() => {
    const items: Array<{ id: string; title: string; kind: 'Recipe' | 'Reel'; to: string; at: string; status: string; coverAssetId?: string; isDemo?: boolean }> = [
      ...recipes.map((r) => ({ id: r.id, title: r.title, kind: 'Recipe' as const, to: `/recipes/${r.id}`, at: r.updatedAt, status: r.status, coverAssetId: r.coverAssetId, isDemo: r.isDemo })),
      ...reels.map((r) => ({ id: r.id, title: r.title, kind: 'Reel' as const, to: `/reels/${r.id}`, at: r.updatedAt, status: r.status, coverAssetId: r.coverAssetId ?? recipes.find((x) => x.id === r.recipeId)?.coverAssetId, isDemo: r.isDemo })),
    ]
    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6)
  }, [recipes, reels])

  const hello = greeting(now)
  const desktop = useDesktopBuild()
  const tagline = filmingToday.length ? t('Your kitchen is your studio.') : t('Let’s create something delicious.')

  const quick = [
    { label: t('New Recipe'), icon: BookOpen, to: '/recipes/new' },
    { label: t('Create Reel'), icon: Clapperboard, to: '/reels?new=1' },
    { label: t('Generate Ideas'), icon: Sparkles, to: '/assistant' },
    { label: t('Start Filming'), icon: Camera, to: nextFilming ? `/filming/${nextFilming.id}` : filmingToday[0] ? `/filming/${filmingToday[0].id}` : '/reels' },
    { label: t('Add Inspiration'), icon: Lightbulb, to: '/inspiration?new=1' },
  ]

  return (
    <PageContainer>
      <header className="mb-9 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="eyebrow mb-3">{fmtDate(now, 'EEEE, d MMMM yyyy')}</div>
          <h1 className="display text-[46px] leading-[1.02] text-ink md:text-[60px]">
            {hello}{profile.name ? `, ${profile.name}` : ''}.<br />
            <span className="text-muted">{tagline}</span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:flex-nowrap">
          {desktop && (
            <a href={desktop.url} download={desktop.file} title={t('Desktop app for Windows · {size} MB', { size: Math.round((desktop.size ?? 0) / 1024 / 1024) })} className="flex h-10 items-center gap-2 rounded-full bg-ink px-4 font-meta text-[13px] font-semibold text-paper transition hover:bg-ink/90">
              <Download className="size-4" /> {t('Download for PC')}
            </a>
          )}
          <button onClick={() => setPalette(true)} className={cn('h-10 w-[260px] items-center gap-2 rounded-full border border-line bg-white px-4 text-[13px] text-muted transition-colors hover:border-line-strong', desktop ? 'hidden 2xl:flex' : 'flex')}>
            <Search className="size-4" /> <span className="flex-1 text-left">{t('Search recipes, reels…')}</span> <Kbd>⌘K</Kbd>
          </button>
          <Link to="/settings" className="relative flex size-10 items-center justify-center rounded-full border border-line bg-white text-ink-2 hover:border-line-strong" aria-label={`${notifications.length} notifications`} title={t('Notifications are listed below')}>
            <Bell className="size-4" />
            {notifications.length > 0 && <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-clay font-meta text-[9.5px] font-bold text-white">{notifications.length}</span>}
          </Link>
        </div>
      </header>

      <div className="mb-10 grid grid-cols-2 gap-2.5 md:grid-cols-5">
        {quick.map((q, i) => (
          <motion.button key={q.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} onClick={() => nav(q.to)} className={cn('group flex items-center gap-3 rounded-[14px] border px-4 py-3.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]', i === 0 ? 'border-ink bg-ink text-paper' : 'border-line bg-white hover:border-line-strong')}>
            <q.icon className={cn('size-[18px]', i === 0 ? 'text-paper' : 'text-sage')} strokeWidth={1.7} />
            <span className="font-meta text-[13px] font-semibold">{q.label}</span>
          </motion.button>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-8">
          <Section title={t('Today')} eyebrow={t('Overview')} actions={<Link to="/planner" className="link font-meta text-[12px]">{t('Planner')}</Link>}>
            <div className="grid gap-3 sm:grid-cols-2">
              <TodayCard icon={<Camera />} label={t('Filming')} empty={t('Nothing to film today')} to={filmingToday[0] ? `/reels/${filmingToday[0].id}` : nextFilming ? `/reels/${nextFilming.id}` : '/reels'}>
                {filmingToday.length ? filmingToday.map((r) => r.title).join(', ') : nextFilming ? <span className="text-muted">{t('Next:')}{' '}<span className="text-ink">{nextFilming.title}</span> · {relDay(nextFilming.filmingDate)}</span> : null}
              </TodayCard>
              <TodayCard icon={<Video />} label={t('To edit')} empty={t('No videos waiting')} to={toEdit[0] ? `/reels/${toEdit[0].id}?tab=footage` : '/video'}>
                {toEdit.length ? `${toEdit.length} · ${toEdit.map((r) => r.title).join(', ')}` : null}
              </TodayCard>
              <TodayCard icon={<CalendarDays />} label={t('Publishing this week')} empty={t('Nothing scheduled')} to="/planner">
                {toPublish.length ? toPublish.map((r) => `${r.title} (${relDay(r.publishDate)})`).join(' · ') : null}
              </TodayCard>
              <TodayCard icon={<ShoppingBasket />} label={t('Shopping list')} empty={t('Nothing to buy')} to="/shopping">
                {openShopping.length ? tn(openShopping.length, '{n} item to buy', '{n} items to buy') : null}
              </TodayCard>
            </div>
            {(todaysEvents.length > 0 || notifications.length > 0) && (
              <Card className="mt-3" padded={false}>
                <ul className="divide-y divide-line">
                  {notifications.slice(0, 5).map((n) => (
                    <li key={n.id}>
                      <Link to={n.to} className="flex items-center gap-3 px-4 py-3 hover:bg-paper/60">
                        <span className={cn('size-2 shrink-0 rounded-full', n.tone === 'urgent' ? 'bg-clay' : n.tone === 'warning' ? 'bg-honey' : 'bg-sage')} />
                        <span className="min-w-0 flex-1"><span className="text-[13px] font-medium">{n.title}</span><span className="block truncate text-[12px] text-muted">{n.detail}</span></span>
                        <ArrowRight className="size-3.5 text-faint" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </Section>

          <Section title={t('Recent projects')} actions={<Link to="/recipes" className="link font-meta text-[12px]">{t('All recipes')}</Link>}>
            {recent.length === 0 ? (
              <EmptyState compact icon={<BookOpen />} title={t('Your studio is empty')} description={t('Start with a recipe — everything else (reels, shotlists, shopping) builds on it.')} action={<Button variant="primary" icon={<Plus />} onClick={() => nav('/recipes/new')}>{t('New recipe')}</Button>} />
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {recent.map((r) => (
                  <Link key={r.kind + r.id} to={r.to} className="group">
                    <div className="relative overflow-hidden rounded-[14px]">
                      <RecipeCover recipe={{ title: r.title, coverAssetId: r.coverAssetId }} className="aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.03]" rounded={false} />
                      <div className="absolute top-2 left-2 flex gap-1"><Badge tone="ink">{t(r.kind)}</Badge>{r.isDemo && <DemoBadge />}</div>
                    </div>
                    <div className="mt-2 truncate text-[13.5px] font-medium">{r.title}</div>
                    <div className="font-meta text-[11.5px] text-muted">{labelize(r.status)}</div>
                  </Link>
                ))}
              </div>
            )}
          </Section>
        </div>

        <div className="space-y-8">
          <Section title={t('Last 30 days')} eyebrow={t('Performance')} actions={<Link to="/analytics" className="link font-meta text-[12px]">{t('Analytics')}</Link>}>
            <Card>
              {last30.length === 0 ? (
                <div className="py-2 text-[13px] text-muted">
                  {tr('No results recorded in the last 30 days. Cookflow doesn’t connect to Instagram — add your numbers from Instagram Insights in {link}.', { link: <Link to="/analytics" className="link">{t('Analytics')}</Link> })}
                </div>
              ) : (
                <>
                  {perfIsDemo && <div className="mb-3"><DemoBadge /> <span className="ml-1 text-[11.5px] text-muted">{t('Sample numbers, not your results')}</span></div>}
                  <div className="grid grid-cols-2 gap-5">
                    <Mini label={t('Views')} value={compact(tt.views)} />
                    <Mini label={t('Saves')} value={compact(tt.saves)} />
                    <Mini label={t('Followers gained')} value={`+${compact(tt.followers)}`} />
                    <Mini label={t('Avg engagement')} value={pct(tt.engagement)} />
                  </div>
                  <div className="mt-4 border-t border-line pt-3 font-meta text-[11.5px] text-muted">{tn(last30.length, '{n} reel recorded', '{n} reels recorded')} · {t('best: {title}', { title: [...last30].sort((a, b) => engagementRate(b) - engagementRate(a))[0]?.title })}</div>
                </>
              )}
            </Card>
          </Section>

          <Section title={t('Recommendations')} eyebrow={t('From your data')} description={t('Rule-based suggestions computed from your own studio data.')}>
            <div className="space-y-2.5">
              {recs.length === 0 && <Card className="text-[13px] text-muted">{t('Add a few recipes and reels to get suggestions.')}</Card>}
              {recs.map((r, i) => (
                <Card key={i} className="flex items-start gap-3">
                  <TrendingUp className="mt-0.5 size-4 shrink-0 text-sage" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] leading-relaxed text-ink-2">{r.text}</p>
                    <Link to={r.to} className="mt-1.5 inline-flex items-center gap-1 font-meta text-[12px] font-semibold text-sage-dark hover:text-ink">{r.cta} <ArrowRight className="size-3" /></Link>
                  </div>
                </Card>
              ))}
            </div>
          </Section>

          <Section title={t('Pipeline')} actions={<Link to="/reels" className="link font-meta text-[12px]">{t('All reels')}</Link>}>
            <Card padded={false}>
              <Pipeline reels={reels} />
            </Card>
          </Section>
        </div>
      </div>
    </PageContainer>
  )
}

function TodayCard({ icon, label, children, empty, to }: { icon: React.ReactNode; label: string; children: React.ReactNode; empty: string; to: string }) {
  return (
    <Link to={to} className="surface group flex gap-3.5 p-4 transition-all hover:border-line-strong hover:shadow-[var(--shadow-lift)]">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sage-light text-sage-dark [&>svg]:size-4">{icon}</span>
      <div className="min-w-0">
        <div className="eyebrow">{label}</div>
        <div className={cn('mt-1 line-clamp-2 text-[13.5px] leading-snug', children ? 'text-ink' : 'text-muted')}>{children || empty}</div>
      </div>
    </Link>
  )
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="eyebrow">{label}</div>
      <div className="num mt-1 font-display text-[30px] leading-none font-medium">{value}</div>
    </div>
  )
}

function Pipeline({ reels }: { reels: ReelProject[] }) {
  const stages: Array<[string, ReelProject['status'][]]> = [
    ['Ideas', ['idea']],
    ['Planned', ['planned', 'shopping']],
    ['To film', ['ready_to_film', 'filming']],
    ['Editing', ['editing', 'review']],
    ['Ready', ['ready_to_publish']],
    ['Published', ['published']],
  ]
  return (
    <ul className="divide-y divide-line">
      {stages.map(([label, st]) => {
        const list = reels.filter((r) => st.includes(r.status))
        return (
          <li key={label} className="flex items-center gap-3 px-4 py-2.5">
            <Badge tone={STATUS_TONE[st[0]]}>{t(label)}</Badge>
            <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted">{list.map((r) => r.title).join(', ') || '—'}</span>
            <span className="num font-meta text-[13px] font-semibold">{list.length}</span>
          </li>
        )
      })}
    </ul>
  )
}
