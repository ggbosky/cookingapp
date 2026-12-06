import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { AlertTriangle, ArrowLeft, Archive, Check, ChefHat, Clapperboard, Copy, Download, ImagePlus, MoreHorizontal, Pencil, Printer, ShoppingBasket, Sparkles, Thermometer, Timer, Trash2, Minus, Plus, Heart } from 'lucide-react'
import { Badge, Button, Card, EmptyState, IconButton, KeyValue, Menu, PageContainer, Section, Segmented, Select, Tabs } from '@/components/ui'
import { DemoBadge, SourceBadge } from '@/components/shared/badges'
import { MediaPicker } from '@/components/shared/pickers'
import { AssetImage } from '@/components/shared/media'
import { repo, useRow, useSettings, useTable } from '@/data/store'
import { RECIPE_STATUSES, type Recipe } from '@/data/schema'
import { costBreakdown, recipeToText, scaleRecipe, totalMinutes } from '@/lib/recipe'
import { formatIngredientAmount } from '@/lib/units'
import { suggestSubstitutions } from '@/lib/food'
import { cn, copyText, downloadText, labelize, minutes, money, safeFilename } from '@/lib/utils'
import { ago, fmtDate } from '@/lib/dates'
import { addToShoppingList, deleteRecipe, duplicateRecipe } from '@/services/recipes'
import { createReelFromRecipe } from '@/services/reels'
import { useTimers } from '@/stores/timers'
import { attempt, confirmDialog, toast } from '@/stores/ui'
import { STATUS_LABEL, STATUS_TONE } from '@/features/reels/status'
import { RECIPE_STATUS_TONE } from './shared'
import { t, tn, tr } from '@/i18n'

export default function RecipeDetail() {
  const { id } = useParams()
  const recipe = useRow('recipes', id)
  if (recipe === undefined) return <PageContainer><div className="h-96 animate-pulse rounded-2xl bg-paper-2" /></PageContainer>
  if (recipe === null)
    return (
      <PageContainer>
        <EmptyState title={t('Recipe not found')} description={t('It may have been deleted.')} action={<Link to="/recipes"><Button>{t('Back to library')}</Button></Link>} />
      </PageContainer>
    )
  return <Detail r={recipe} />
}

function Detail({ r }: { r: Recipe }) {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const profile = useSettings('profile')
  const prices = useTable('prices')
  const reels = useTable('reels').filter((x) => x.recipeId === r.id)
  const [servings, setServings] = useState(() => Number(params.get('servings')) || r.servings)
  const [units, setUnits] = useState<'metric' | 'us'>(profile.units)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [tab, setTab] = useState<'method' | 'costs' | 'notes' | 'history'>('method')
  const [pickCover, setPickCover] = useState(false)
  const addTimer = useTimers((s) => s.add)
  const scaled = useMemo(() => scaleRecipe(r, servings), [r, servings])
  const cost = useMemo(() => costBreakdown(scaled, prices), [scaled, prices])
  const cur = profile.currency
  const fmt = (q: number | null, u: string) => formatIngredientAmount(q, u, units)

  const groups = useMemo(() => {
    const out: Array<{ group?: string; items: typeof scaled.ingredients }> = []
    for (const i of scaled.ingredients) {
      const last = out[out.length - 1]
      if (!last || last.group !== i.group) out.push({ group: i.group, items: [i] })
      else last.items.push(i)
    }
    return out
  }, [scaled])

  const createReel = () =>
    attempt(async () => {
      const res = await createReelFromRecipe(r)
      if (res.warning) toast.warning(t('Reel created — shotlist could not be generated'), res.warning)
      else toast.success(t('Reel project created'), res.generatedWith ? t('Concept & shotlist: {source}', { source: res.generatedWith }) : undefined)
      nav(`/reels/${res.reel.id}`)
    })

  const remove = async () => {
    if (!(await confirmDialog({ title: t('Delete “{name}”?', { name: r.title }), description: reels.length ? tn(reels.length, '{n} linked reel will stay but lose the link to this recipe.', '{n} linked reels will stay but lose the link to this recipe.') : t('This cannot be undone.'), confirmLabel: t('Delete recipe'), tone: 'danger' }))) return
    await deleteRecipe(r.id)
    toast.success(t('Recipe deleted'))
    nav('/recipes')
  }

  return (
    <PageContainer wide>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link to="/recipes" className="inline-flex items-center gap-1.5 font-meta text-[12.5px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-3.5" />{' '}{t('Recipe Library')}</Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button icon={<ChefHat />} onClick={() => nav(`/cook/${r.id}?servings=${servings}`)}>{t('Cooking mode')}</Button>
          <Button icon={<Pencil />} onClick={() => nav(`/recipes/${r.id}/edit`)}>{t('Edit')}</Button>
          <Button variant="primary" icon={<Clapperboard />} onClick={createReel}>{t('Create reel')}</Button>
          <Menu
            trigger={(p) => <IconButton {...p} label={t('More actions')}><MoreHorizontal /></IconButton>}
            items={[
              { label: t('Add to shopping list'), icon: <ShoppingBasket />, onClick: () => attempt(async () => { const res = await addToShoppingList([{ recipe: r, servings }], true); toast.success(t('Shopping list updated'), t('{added} added, {merged} merged', { added: res.added, merged: res.merged }) + ' · ' + t('pantry stock subtracted')) }) },
              { label: t('Ask creative director'), icon: <Sparkles />, onClick: () => nav(`/assistant?recipe=${r.id}`) },
              { label: t('Copy as text'), icon: <Copy />, onClick: async () => { await copyText(recipeToText(scaled, units, fmt)); toast.success(t('Recipe copied')) } },
              { label: t('Download .txt'), icon: <Download />, onClick: () => downloadText(recipeToText(scaled, units, fmt), `${safeFilename(r.title)}.txt`) },
              { label: t('Print'), icon: <Printer />, onClick: () => window.print() },
              { label: t('Duplicate'), icon: <Copy />, onClick: () => attempt(async () => { const c = await duplicateRecipe(r); nav(`/recipes/${c.id}`) }) },
              { label: r.status === 'archived' ? t('Unarchive') : t('Archive'), icon: <Archive />, onClick: () => repo.update('recipes', r.id, { status: r.status === 'archived' ? 'draft' : 'archived' }) },
              'divider',
              { label: t('Delete'), icon: <Trash2 />, danger: true, onClick: remove },
            ]}
          />
        </div>
      </div>

      {r.needsVerification && (
        <div className="mb-6 flex items-start gap-3 rounded-[14px] border border-honey/40 bg-honey-light px-4 py-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-honey" />
          <div className="flex-1 text-[13px] text-ink-2">
            <b>{r.source.type === 'ai' ? t('Draft generated by an AI model.') : t('Draft generated by the local engine.')}</b>{' '}{t('Quantities, times and temperatures have not been tested. Cook it once and adjust before filming.')}</div>
          <Button size="sm" icon={<Check />} onClick={() => repo.update('recipes', r.id, (x) => ({ needsVerification: false, history: [...x.history, { at: new Date().toISOString(), summary: t('Marked as verified') }] }))}>{t('Mark verified')}</Button>
        </div>
      )}

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          {/* Hero */}
          <div className="grid gap-7 md:grid-cols-[1.1fr_1fr] md:items-end">
            <div className="group relative overflow-hidden rounded-[20px]">
              <AssetImage assetId={r.coverAssetId} label={r.title} className="aspect-[4/5] md:aspect-[4/5]" alt={r.title} />
              <button onClick={() => setPickCover(true)} className="no-print absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 font-meta text-[12px] font-semibold opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 focus:opacity-100"><ImagePlus className="size-3.5" />{r.coverAssetId ? t('Change photo') : t('Add photo')}</button>
            </div>
            <div className="pb-2">
              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                <Badge tone={RECIPE_STATUS_TONE[r.status]}>{labelize(r.status)}</Badge>
                {r.isDemo && <DemoBadge />}
                {(r.source.type === 'ai' || r.source.type === 'local-engine') && <SourceBadge isAI={r.source.type === 'ai'} />}
                <button onClick={() => repo.update('recipes', r.id, { favorite: !r.favorite })} className={cn('no-print ml-1', r.favorite ? 'text-clay' : 'text-faint hover:text-ink')} aria-label={t('Toggle favourite')}><Heart className={cn('size-4', r.favorite && 'fill-current')} /></button>
              </div>
              <div className="eyebrow mb-2">{r.categories.map(labelize).join(' · ') || t('Recipe')}</div>
              <h1 className="display text-[48px] leading-[0.98] md:text-[58px]">{r.title}</h1>
              {r.description && <p className="mt-4 text-[15px] leading-relaxed text-ink-2">{r.description}</p>}
              <div className="mt-6 grid grid-cols-4 gap-3 border-y border-line py-4">
                <Meta label={t('Prep')} value={minutes(r.prepMin)} />
                <Meta label={t('Cook')} value={minutes(r.cookMin)} />
                <Meta label={r.restMin ? t('Rest') : t('Total')} value={minutes(r.restMin ?? totalMinutes(r))} />
                <Meta label={t('Level')} value={labelize(r.difficulty)} />
              </div>
              {r.tags.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{r.tags.map((tt) => <Badge key={tt} tone="outline">#{tt}</Badge>)}</div>}
            </div>
          </div>

          {/* Ingredients + method */}
          <div className="mt-12 grid gap-10 md:grid-cols-[300px_minmax(0,1fr)]">
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="display text-[28px]">{t('Ingredients')}</h2>
              </div>
              <div className="no-print mb-4 flex items-center justify-between gap-2 rounded-[12px] bg-paper-2 p-1.5">
                <div className="flex items-center gap-1">
                  <IconButton size="sm" variant="ghost" label={t('Fewer servings')} onClick={() => setServings((s) => Math.max(1, s - 1))}><Minus /></IconButton>
                  <span className="num min-w-[78px] text-center font-meta text-[13px] font-semibold">{tn(servings, '{n} serving', '{n} servings')}</span>
                  <IconButton size="sm" variant="ghost" label={t('More servings')} onClick={() => setServings((s) => Math.min(100, s + 1))}><Plus /></IconButton>
                </div>
                <Segmented size="sm" value={units} onChange={setUnits} options={[{ value: 'metric', label: 'g/ml' }, { value: 'us', label: t('US') }]} />
              </div>
              {servings !== r.servings && <div className="no-print mb-3 flex items-center justify-between text-[12px] text-muted">{t('Scaled from {servings}', { servings: r.servings })}<button className="link" onClick={() => setServings(r.servings)}>{t('Reset')}</button></div>}
              {scaled.ingredients.length === 0 ? <p className="text-[13px] text-muted">{t('No ingredients yet.')}</p> : groups.map((g, gi) => (
                <div key={gi} className="mb-4">
                  {g.group && <div className="eyebrow mb-2">{g.group}</div>}
                  <ul className="divide-y divide-line">
                    {g.items.map((i) => {
                      const on = checked.has(i.id)
                      return (
                        <li key={i.id}>
                          <button onClick={() => setChecked((s) => { const n = new Set(s); if (on) n.delete(i.id); else n.add(i.id); return n })} className="flex w-full items-baseline gap-3 py-2 text-left">
                            <span className={cn('num w-[76px] shrink-0 font-meta text-[12.5px] font-semibold', on ? 'text-faint' : 'text-sage-dark')}>{fmt(i.quantity, i.unit)}</span>
                            <span className={cn('text-[14px]', on && 'text-faint line-through')}>{i.name}{i.optional && <span className="text-muted"> {' '}{t('(optional)')}</span>}{i.note && <span className="text-muted">, {i.note}</span>}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </section>

            <section className="min-w-0">
              <Tabs value={tab} onChange={setTab} className="no-print mb-5" tabs={[{ value: 'method', label: t('Method'), count: r.steps.length }, { value: 'costs', label: t('Costs') }, { value: 'notes', label: t('Tips & swaps') }, { value: 'history', label: t('History'), count: r.history.length }]} />
              {tab === 'method' && (
                <ol className="space-y-5">
                  {r.steps.length === 0 && <p className="text-[13px] text-muted">{tr('No steps yet. {link}.', { link: <Link to={`/recipes/${r.id}/edit`} className="link">{t('Add them')}</Link> })}</p>}
                  {r.steps.map((s, idx) => (
                    <li key={s.id} className="flex gap-4">
                      <span className="font-display text-[32px] leading-none text-sage">{String(idx + 1).padStart(2, '0')}</span>
                      <div className="min-w-0 flex-1 pt-1">
                        <p className="text-[15px] leading-relaxed text-ink-2">{s.text}</p>
                        {(s.durationMin || s.tempC) && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {s.tempC && <Badge tone="clay" icon={<Thermometer />}>{t('{tempC}°C', { tempC: s.tempC })}</Badge>}
                            {s.durationMin ? (
                              <button className="no-print inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 font-meta text-[11.5px] font-semibold hover:border-ink" onClick={() => { addTimer(t('{title} · step {n}', { title: r.title, n: idx + 1 }), Math.round(s.durationMin! * 60), r.id); toast.info(t('Timer started: {time}', { time: minutes(s.durationMin) })) }}>
                                <Timer className="size-3" />{' '}{t('Start {durationMin} timer', { durationMin: minutes(s.durationMin) })}</button>
                            ) : null}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              {tab === 'costs' && (
                <div>
                  <div className="mb-4 grid grid-cols-3 gap-3">
                    <Card><div className="eyebrow">{t('Ingredients')}</div><div className="num mt-1 font-display text-[28px]">{money(cost.total, cur)}</div></Card>
                    <Card><div className="eyebrow">{t('Per serving')}</div><div className="num mt-1 font-display text-[28px]">{money(cost.perServing, cur)}</div></Card>
                    <Card><div className="eyebrow">{t('Incl. filming')}</div><div className="num mt-1 font-display text-[28px]">{money(cost.withFilming, cur)}</div></Card>
                  </div>
                  {!cost.complete && <p className="mb-3 text-[12.5px] text-muted">{tr(cost.missing > 1 ? '{count} ingredients have no price. Add prices in {link} or on the ingredient.' : '{count} ingredient has no price. Add prices in {link} or on the ingredient.', { count: cost.missing, link: <Link to="/studio?tab=costs" className="link">{t('Cost Calculator')}</Link> })}</p>}
                  <Card padded={false}>
                    <ul className="divide-y divide-line text-[13px]">
                      {cost.lines.map((l) => (
                        <li key={l.ingredient.id} className="flex items-center gap-3 px-4 py-2">
                          <span className="flex-1">{l.ingredient.name}</span>
                          <span className="font-meta text-[11px] text-muted">{l.source === 'manual' ? t('manual') : l.source === 'price-book' ? t('price book') : t('no price')}</span>
                          <span className="num w-20 text-right">{l.cost != null ? money(l.cost, cur) : '—'}</span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                  <p className="mt-2 text-[11.5px] text-muted">{t('Estimates for {servings} servings. Filming extras (props, backup portions): {0} — set in Edit.', { servings: servings, '0': money(r.filmingCost ?? 0, cur) })}</p>
                </div>
              )}
              {tab === 'notes' && (
                <div className="space-y-6">
                  {r.tips.length > 0 && <div><div className="eyebrow mb-2">{t('Tips')}</div><ul className="list-disc space-y-1.5 pl-5 text-[14px] text-ink-2">{r.tips.map((tt, i) => <li key={i}>{tt}</li>)}</ul></div>}
                  <div>
                    <div className="eyebrow mb-2">{t('Substitutions')}</div>
                    <ul className="space-y-2 text-[13.5px]">
                      {r.substitutions.map((s, i) => <li key={i}><b>{s.ingredient}</b> → {s.options.join(' · ')}</li>)}
                      {r.ingredients.filter((i) => !r.substitutions.some((s) => s.ingredient.toLowerCase() === i.name.toLowerCase())).map((i) => ({ i, opts: suggestSubstitutions(i.name) })).filter((x) => x.opts.length).slice(0, 6).map(({ i, opts }) => (
                        <li key={i.id} className="text-ink-2"><b>{i.name}</b> → {opts.join(' · ')} <span className="font-meta text-[10.5px] text-muted">{t('(general suggestion)')}</span></li>
                      ))}
                    </ul>
                  </div>
                  {r.notes && <div><div className="eyebrow mb-2">{t('Notes')}</div><p className="whitespace-pre-wrap text-[14px] text-ink-2">{r.notes}</p></div>}
                  {r.nutrition && Object.values(r.nutrition).some((v) => v != null) && (
                    <div><div className="eyebrow mb-2">{t('Nutrition per serving (estimate)')}</div><KeyValue items={[[t('Energy'), r.nutrition.kcal ? `${r.nutrition.kcal} kcal` : '—'], [t('Protein'), r.nutrition.protein ? `${r.nutrition.protein} g` : '—'], [t('Carbs'), r.nutrition.carbs ? `${r.nutrition.carbs} g` : '—'], [t('Fat'), r.nutrition.fat ? `${r.nutrition.fat} g` : '—']]} /></div>
                  )}
                </div>
              )}
              {tab === 'history' && (
                <ol className="space-y-3 border-l border-line pl-5">
                  {[...r.history].reverse().map((h, i) => (
                    <li key={i} className="relative">
                      <span className="absolute top-1.5 -left-[24.5px] size-2 rounded-full bg-sage" />
                      <div className="text-[13px]">{h.summary}</div>
                      <div className="font-meta text-[11px] text-muted">{fmtDate(h.at, 'd MMM yyyy, HH:mm')}</div>
                    </li>
                  ))}
                  {r.history.length === 0 && <li className="text-[13px] text-muted">{t('No changes recorded.')}</li>}
                </ol>
              )}
            </section>
          </div>
        </div>

        {/* Context panel */}
        <aside className="no-print space-y-6">
          <Card>
            <div className="eyebrow mb-2">{t('Status')}</div>
            <Select value={r.status} onChange={(e) => repo.update('recipes', r.id, { status: e.target.value as Recipe['status'] })} options={RECIPE_STATUSES.map((s) => ({ value: s, label: labelize(s) }))} />
            <div className="mt-4 grid grid-cols-2 gap-3 text-[12px]">
              <div><div className="text-muted">{t('Cost / serving')}</div><div className="num font-semibold">{money(cost.perServing, cur)}</div></div>
              <div><div className="text-muted">{t('Edited')}</div><div className="font-semibold">{ago(r.updatedAt)}</div></div>
            </div>
          </Card>
          <Section title={t('Reels')} actions={<Button size="xs" icon={<Plus />} onClick={createReel}>{t('New')}</Button>}>
            {reels.length === 0 ? (
              <Card className="text-[13px] text-muted">{t('Not filmed yet. Create a Reel to get a recipe-specific shotlist and filming plan.')}</Card>
            ) : (
              <div className="space-y-2">
                {reels.map((x) => (
                  <Link key={x.id} to={`/reels/${x.id}`} className="surface flex items-center gap-3 p-3 hover:border-line-strong">
                    <Clapperboard className="size-4 text-sage" />
                    <div className="min-w-0 flex-1"><div className="truncate text-[13px] font-medium">{x.title}</div><div className="font-meta text-[11px] text-muted">{x.publishDate ? t('Publish {date}', { date: fmtDate(x.publishDate, 'd MMM') }) : t('Not scheduled')}</div></div>
                    <Badge tone={STATUS_TONE[x.status]}>{STATUS_LABEL[x.status]}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </Section>
          <Section title={t('Next steps')}>
            <div className="grid gap-2">
              <Button className="justify-start" icon={<ShoppingBasket />} onClick={() => attempt(async () => { const res = await addToShoppingList([{ recipe: r, servings }], true); toast.success(t('Added to shopping list'), `${res.added} new, ${res.merged} merged`) })}>{t('Add ingredients to shopping list')}</Button>
              <Button className="justify-start" icon={<Sparkles />} onClick={() => nav(`/reels/styling?recipe=${r.id}`)}>{t('Food styling ideas')}</Button>
              <Button className="justify-start" icon={<ChefHat />} onClick={() => nav(`/cook/${r.id}?servings=${servings}`)}>{t('Cook step by step')}</Button>
            </div>
          </Section>
        </aside>
      </div>

      <MediaPicker open={pickCover} onClose={() => setPickCover(false)} kind="image" uploadCategory="photo" defaults={{ recipeId: r.id }} title={t('Choose a recipe photo')} onPick={([a]) => a && repo.update('recipes', r.id, { coverAssetId: a.id })} />
    </PageContainer>
  )
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="eyebrow">{label}</div>
      <div className="mt-1 font-meta text-[14px] font-semibold">{value}</div>
    </div>
  )
}
