import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CalendarPlus, Clock, Plus, Printer, ShoppingBasket, Trash2, X } from 'lucide-react'
import { Badge, Button, Card, Checkbox, EmptyState, Field, IconButton, Input, Section } from '@/components/ui'
import { RecipePicker, RecipeCover } from '@/components/shared/pickers'
import { DemoBadge } from '@/components/shared/badges'
import { repo, useTable } from '@/data/store'
import type { Recipe } from '@/data/schema'
import { planBatchDay, slotTime } from '@/lib/batch'
import { cn, minutes } from '@/lib/utils'
import { fmtDate } from '@/lib/dates'
import { addToShoppingList } from '@/services/recipes'
import { attempt, confirmDialog, toast } from '@/stores/ui'

const KIND: Record<string, string> = { shopping: 'bg-honey-light border-honey/40', prep: 'bg-paper-2 border-line-strong', cook: 'bg-clay-light border-clay/30', passive: 'bg-sky-light/60 border-sky/30 border-dashed', film: 'bg-sage-light border-sage/40', setup: 'bg-white border-line', cleanup: 'bg-white border-line', break: 'bg-white border-line' }

export function BatchPlanner() {
  const recipes = useTable('recipes')
  const plans = useTable('plans').filter((p) => p.kind === 'batch-day')
  const [sel, setSel] = useState<Recipe[]>([])
  const [pick, setPick] = useState(false)
  const [date, setDate] = useState('')
  const [start, setStart] = useState('09:00')
  const [shopping, setShopping] = useState(true)
  const plan = useMemo(() => (sel.length ? planBatchDay(sel, { includeShopping: shopping }) : null), [sel, shopping])

  const save = () =>
    attempt(async () => {
      if (!plan) return
      const p = await repo.create('plans', { name: `Batch day: ${sel.map((r) => r.title).join(', ')}`.slice(0, 90), description: '', kind: 'batch-day', date: date || undefined, startTime: start, recipeIds: sel.map((r) => r.id), reelIds: [], schedule: plan.slots })
      if (date) await repo.create('events', { title: `Batch filming day (${sel.length} recipes)`, date, time: start, type: 'filming', notes: plan.slots.map((s) => `${slotTime(start, s.start)} ${s.title}`).join('\n'), done: false })
      toast.success('Batch day saved', date ? 'Added to the calendar.' : 'Set a date to add it to the calendar.')
      return p
    })

  return (
    <div className="grid gap-8 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className="space-y-4">
        <Card>
          <div className="mb-3 flex items-center justify-between"><span className="eyebrow">Recipes for the day</span><Button size="xs" icon={<Plus />} onClick={() => setPick(true)}>Choose</Button></div>
          {sel.length === 0 ? <p className="text-[13px] text-muted">Pick 2–5 recipes to cook and film in one session.</p> : (
            <ul className="space-y-2">{sel.map((r) => <li key={r.id} className="flex items-center gap-2.5"><RecipeCover recipe={r} className="size-10 shrink-0" /><span className="min-w-0 flex-1 truncate text-[13px]">{r.title}</span><IconButton size="xs" label="Remove" onClick={() => setSel(sel.filter((x) => x.id !== r.id))}><X /></IconButton></li>)}</ul>
          )}
        </Card>
        <Card className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Start"><Input type="time" value={start} onChange={(e) => setStart(e.target.value || '09:00')} /></Field>
          </div>
          <Checkbox checked={shopping} onChange={setShopping} label="Include a shopping trip" />
          <div className="flex flex-wrap gap-2 pt-1">
            <Button variant="primary" icon={<CalendarPlus />} disabled={!plan} onClick={save}>Save plan</Button>
            <Button icon={<ShoppingBasket />} disabled={!sel.length} onClick={() => attempt(async () => { const r = await addToShoppingList(sel.map((recipe) => ({ recipe, servings: recipe.servings })), true); toast.success('Combined shopping list ready', `${r.added} new, ${r.merged} merged`) })}>Shopping list</Button>
            <Button variant="ghost" icon={<Printer />} disabled={!plan} onClick={() => window.print()}>Print</Button>
          </div>
        </Card>
        {plans.length > 0 && (
          <Section title="Saved batch days">
            <div className="space-y-2">
              {plans.map((p) => (
                <Card key={p.id} className="flex items-center gap-2 !p-3">
                  <button className="min-w-0 flex-1 text-left" onClick={() => { setSel(p.recipeIds.map((id) => recipes.find((r) => r.id === id)).filter(Boolean) as Recipe[]); setDate(p.date ?? ''); setStart(p.startTime ?? '09:00') }}>
                    <div className="truncate text-[13px] font-medium">{p.name}</div><div className="font-meta text-[11px] text-muted">{p.date ? fmtDate(p.date) : 'No date'} · {p.recipeIds.length} recipes</div>
                  </button>
                  {p.isDemo && <DemoBadge />}
                  <IconButton size="xs" label="Delete plan" onClick={async () => { if (await confirmDialog({ title: 'Delete this batch plan?', confirmLabel: 'Delete', tone: 'danger' })) repo.remove('plans', p.id) }}><Trash2 /></IconButton>
                </Card>
              ))}
            </div>
          </Section>
        )}
      </div>
      <div className="min-w-0">
        {!plan ? (
          <EmptyState icon={<Clock />} title="Plan a batch filming day" description="Cookflow orders the work so long chill and oven times overlap, shares mise en place, groups ingredient flat-lays and leaves hero shots for the end." />
        ) : (
          <div>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div><div className="eyebrow">Schedule{date ? ` · ${fmtDate(date, 'EEEE d MMM')}` : ''}</div><div className="font-display text-[32px] leading-tight">{slotTime(start, 0)} – {slotTime(start, plan.totalMinutes)} <span className="text-muted">· {minutes(plan.totalMinutes)}</span></div></div>
              <Badge tone="outline">Rule-based plan · adjust to your kitchen</Badge>
            </div>
            {plan.analysis.sharedIngredients.length > 0 && <p className="mb-4 text-[13px] text-ink-2"><b>Shared ingredients:</b> {plan.analysis.sharedIngredients.slice(0, 8).map((s) => s.name).join(', ')}</p>}
            <ol className="relative space-y-2 border-l border-line pl-5">
              {plan.slots.map((s) => (
                <li key={s.id} className="relative">
                  <span className="absolute top-3 -left-[25px] size-2 rounded-full bg-ink" />
                  <div className={cn('rounded-[12px] border p-3.5', KIND[s.kind])}>
                    <div className="flex flex-wrap items-baseline gap-x-3"><span className="num font-meta text-[12.5px] font-bold">{slotTime(start, s.start)}–{slotTime(start, s.start + s.duration)}</span><span className="text-[14px] font-semibold">{s.title}</span><span className="ml-auto font-meta text-[11px] text-muted">{minutes(s.duration)} · {s.kind}</span></div>
                    <p className="mt-1 text-[12.5px] text-ink-2">{s.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-[12px] text-muted">Passive blocks (dashed) run in parallel with active work. Shotlists for each recipe: <Link to="/reels" className="link">Reel Director</Link>.</p>
          </div>
        )}
      </div>
      <RecipePicker open={pick} onClose={() => setPick(false)} multiple initial={sel.map((r) => r.id)} onPick={setSel} title="Recipes for the batch day" />
    </div>
  )
}
