import { dndAccessibility } from '@/components/shared/dnd'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { addDays, addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek, subMonths, subWeeks } from 'date-fns'
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { CalendarDays, ChevronLeft, ChevronRight, Clapperboard, Plus, Trash2 } from 'lucide-react'
import { Badge, Button, Checkbox, EmptyState, Field, IconButton, Input, Modal, PageContainer, PageHeader, Segmented, Select, Tabs, Textarea } from '@/components/ui'
import { DemoBadge } from '@/components/shared/badges'
import { repo, saveSettings, useSettings, useTable } from '@/data/store'
import { CONTENT_STATUSES, type CalendarEvent, type ReelProject } from '@/data/schema'
import { cn } from '@/lib/utils'
import { fmtDate, todayISO } from '@/lib/dates'
import { confirmDialog, toast } from '@/stores/ui'
import { STATUS_LABEL, STATUS_TONE } from '@/features/reels/status'
import { CreateReelModal } from '@/features/reels/CreateReelModal'
import { BatchPlanner } from './BatchPlanner'
import { t } from '@/i18n'

interface Item { id: string; date: string; label: string; kind: 'film' | 'publish' | 'deadline' | 'event'; tone: string; to?: string; reel?: ReelProject; event?: CalendarEvent; isDemo?: boolean; time?: string; done?: boolean }

const KIND_STYLE: Record<Item['kind'], string> = {
  film: 'bg-clay-light text-clay border-clay/30',
  publish: 'bg-sage-light text-sage-dark border-sage/30',
  deadline: 'bg-rose-light text-rose border-rose/30',
  event: 'bg-sky-light text-sky border-sky/30',
}

export default function Planner() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as 'calendar' | 'batch') ?? 'calendar'
  return (
    <PageContainer wide>
      <PageHeader eyebrow={t('Organize')} title={t('Content Planner')} description={t('Filming days, publishing dates, deadlines and batch-cooking days in one calendar.')} />
      <Tabs className="mb-6" value={tab} onChange={(v) => setParams(v === 'calendar' ? {} : { tab: v }, { replace: true })} tabs={[{ value: 'calendar', label: t('Calendar') }, { value: 'batch', label: t('Batch filming day') }]} />
      {tab === 'calendar' ? <CalendarView /> : <BatchPlanner />}
    </PageContainer>
  )
}

function CalendarView() {
  const nav = useNavigate()
  const prefs = useSettings('prefs')
  const view = prefs.plannerView
  const reels = useTable('reels')
  const events = useTable('events')
  const collabs = useTable('collaborations')
  const [cursor, setCursor] = useState(new Date())
  const [editEvent, setEditEvent] = useState<Partial<CalendarEvent> | null>(null)
  const [newReelDate, setNewReelDate] = useState<string | null>(null)
  const [dayMenu, setDayMenu] = useState<string | null>(null)
  const today = todayISO()

  const items = useMemo(() => {
    const out: Item[] = []
    for (const r of reels) {
      if (r.filmingDate && r.status !== 'published') out.push({ id: `f-${r.id}`, date: r.filmingDate, label: r.title, kind: 'film', tone: 'clay', to: `/reels/${r.id}`, reel: r, isDemo: r.isDemo })
      if (r.publishDate) out.push({ id: `p-${r.id}`, date: r.publishDate, label: r.title, kind: 'publish', tone: 'sage', to: `/reels/${r.id}`, reel: r, isDemo: r.isDemo, done: r.status === 'published' })
      if (r.deadline && r.deadline !== r.publishDate) out.push({ id: `d-${r.id}`, date: r.deadline, label: `Deadline: ${r.title}`, kind: 'deadline', tone: 'rose', to: `/reels/${r.id}`, reel: r })
    }
    for (const c of collabs) if (c.deadline && !['delivered', 'paid'].includes(c.status)) out.push({ id: `c-${c.id}`, date: c.deadline, label: `${c.brand} deadline`, kind: 'deadline', tone: 'rose', to: `/collaborations?id=${c.id}`, isDemo: c.isDemo })
    for (const e of events) out.push({ id: `e-${e.id}`, date: e.date, label: e.title, kind: 'event', tone: 'sky', event: e, isDemo: e.isDemo, time: e.time, done: e.done })
    return out.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
  }, [reels, events, collabs])
  const byDay = useMemo(() => {
    const m = new Map<string, Item[]>()
    for (const i of items) m.set(i.date, [...(m.get(i.date) ?? []), i])
    return m
  }, [items])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const onDragEnd = async (e: DragEndEvent) => {
    if (!e.over) return
    const target = String(e.over.id)
    if (view === 'board') {
      const reelId = String(e.active.id).replace(/^p-/, '')
      if (CONTENT_STATUSES.includes(target as ReelProject['status'])) await repo.update('reels', reelId, { status: target as ReelProject['status'] })
      return
    }
    const item = items.find((i) => i.id === e.active.id)
    if (!item) return
    if (item.date === target) return
    if (item.kind === 'film' && item.reel) await repo.update('reels', item.reel.id, { filmingDate: target })
    else if (item.kind === 'publish' && item.reel) await repo.update('reels', item.reel.id, { publishDate: target })
    else if (item.kind === 'deadline' && item.reel) await repo.update('reels', item.reel.id, { deadline: target })
    else if (item.event) await repo.update('events', item.event.id, { date: target })
    else return toast.info(t('Change this date in the collaboration'))
    toast.success(t('Moved to {date}', { date: fmtDate(target, 'EEE d MMM') }))
  }

  const days = useMemo(() => {
    if (view === 'month') return eachDayOfInterval({ start: startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 }) })
    return eachDayOfInterval({ start: startOfWeek(cursor, { weekStartsOn: 1 }), end: endOfWeek(cursor, { weekStartsOn: 1 }) })
  }, [cursor, view])

  const move = (dir: 1 | -1) => setCursor((c) => (view === 'week' ? (dir > 0 ? addWeeks(c, 1) : subWeeks(c, 1)) : dir > 0 ? addMonths(c, 1) : subMonths(c, 1)))
  const open = (i: Item) => (i.event ? setEditEvent(i.event) : i.to && nav(i.to))

  const saveEvent = async () => {
    if (!editEvent?.title?.trim() || !editEvent.date) return toast.error(t('Title and date are required'))
    const data = { title: editEvent.title.trim(), date: editEvent.date, time: editEvent.time || undefined, type: editEvent.type ?? 'other', notes: editEvent.notes ?? '', done: !!editEvent.done, reelId: editEvent.reelId, collaborationId: editEvent.collaborationId }
    if (editEvent.id) await repo.update('events', editEvent.id, data)
    else await repo.create('events', data)
    setEditEvent(null)
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        {view !== 'agenda' && view !== 'board' && (
          <div className="flex items-center gap-1">
            <IconButton label={t('Previous')} onClick={() => move(-1)}><ChevronLeft /></IconButton>
            <Button size="sm" variant="ghost" onClick={() => setCursor(new Date())}>{t('Today')}</Button>
            <IconButton label={t('Next')} onClick={() => move(1)}><ChevronRight /></IconButton>
            <h2 className="ml-2 font-display text-[22px] sm:text-[28px]">{view === 'week' ? t('Week of {date}', { date: fmtDate(days[0], 'd MMM yyyy') }) : fmtDate(cursor, 'MMMM yyyy')}</h2>
          </div>
        )}
        <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
          <Segmented size="sm" value={view} onChange={(v) => saveSettings('prefs', { plannerView: v })} options={[{ value: 'month', label: t('Month') }, { value: 'week', label: t('Week') }, { value: 'agenda', label: t('Agenda') }, { value: 'board', label: t('Board view') }]} />
          <Button size="sm" icon={<Plus />} onClick={() => setEditEvent({ date: today, type: 'other', done: false, notes: '' })}>{t('Event')}</Button>
          <Button size="sm" variant="primary" icon={<Clapperboard />} onClick={() => setNewReelDate(today)}>{t('Plan reel')}</Button>
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-3 font-meta text-[11.5px] text-muted">
        {(['film', 'publish', 'deadline', 'event'] as const).map((k) => <span key={k} className="inline-flex items-center gap-1.5"><span className={cn('size-2.5 rounded-sm border', KIND_STYLE[k])} />{k === 'film' ? t('Filming') : k === 'publish' ? t('Publishing') : k === 'deadline' ? t('Deadline') : t('Event')}</span>)}
        <span className="ml-auto">{t('Drag items to reschedule')}</span>
      </div>

      <DndContext accessibility={dndAccessibility} sensors={sensors} onDragEnd={onDragEnd}>
        {view === 'month' || view === 'week' ? (
          <div className="overflow-hidden rounded-[16px] border border-line bg-white">
            <div className="grid grid-cols-7 border-b border-line bg-paper-2/50">{[t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri'), t('Sat'), t('Sun')].map((d) => <div key={d} className="px-3 py-2 font-meta text-[11px] font-bold tracking-wide text-muted uppercase">{d}</div>)}</div>
            <div className="grid grid-cols-7">
              {days.map((d) => {
                const iso = format(d, 'yyyy-MM-dd')
                return (
                  <DayCell key={iso} iso={iso} dim={view === 'month' && !isSameMonth(d, cursor)} today={iso === today} tall={view === 'week'} label={fmtDate(d, view === 'week' ? 'EEE d' : 'd')} onAdd={() => setDayMenu(iso)}>
                    {(byDay.get(iso) ?? []).map((i) => <ItemChip key={i.id} item={i} onOpen={() => open(i)} />)}
                  </DayCell>
                )
              })}
            </div>
          </div>
        ) : view === 'agenda' ? (
          <Agenda items={items} onOpen={open} />
        ) : (
          <Board reels={reels} />
        )}
      </DndContext>

      <Modal open={!!dayMenu} onClose={() => setDayMenu(null)} title={dayMenu ? fmtDate(dayMenu, 'EEEE d MMMM') : ''} size="sm">
        <div className="grid gap-2">
          <Button className="justify-start" icon={<Clapperboard />} onClick={() => { setNewReelDate(dayMenu); setDayMenu(null) }}>{t('Plan a reel to publish this day')}</Button>
          <Button className="justify-start" icon={<CalendarDays />} onClick={() => { setEditEvent({ date: dayMenu!, type: 'other', done: false, notes: '' }); setDayMenu(null) }}>{t('Add an event')}</Button>
          {reels.filter((r) => !r.filmingDate && r.status !== 'published').length > 0 && (
            <Field label={t('Schedule filming for an existing reel')}>
              <Select value="" onChange={async (e) => { if (e.target.value) { await repo.update('reels', e.target.value, { filmingDate: dayMenu! }); toast.success(t('Filming scheduled')); setDayMenu(null) } }} options={[{ value: '', label: t('Choose reel…') }, ...reels.filter((r) => !r.filmingDate && r.status !== 'published').map((r) => ({ value: r.id, label: r.title }))]} />
            </Field>
          )}
        </div>
      </Modal>
      <Modal open={!!editEvent} onClose={() => setEditEvent(null)} title={editEvent?.id ? t('Edit event') : t('New event')} footer={<div className="flex w-full justify-between">{editEvent?.id ? <Button variant="ghost" icon={<Trash2 />} onClick={async () => { if (await confirmDialog({ title: t('Delete event?'), confirmLabel: t('Delete'), tone: 'danger' })) { await repo.remove('events', editEvent.id!); setEditEvent(null) } }}>{t('Delete')}</Button> : <span />}<div className="flex gap-2"><Button variant="ghost" onClick={() => setEditEvent(null)}>{t('Cancel')}</Button><Button variant="primary" onClick={saveEvent}>{t('Save')}</Button></div></div>}>
        {editEvent && (
          <div className="grid gap-4">
            <Field label={t('Title')} required><Input autoFocus value={editEvent.title ?? ''} onChange={(e) => setEditEvent({ ...editEvent, title: e.target.value })} /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label={t('Date')} required><Input type="date" value={editEvent.date ?? ''} onChange={(e) => setEditEvent({ ...editEvent, date: e.target.value })} /></Field>
              <Field label={t('Time')}><Input type="time" value={editEvent.time ?? ''} onChange={(e) => setEditEvent({ ...editEvent, time: e.target.value })} /></Field>
              <Field label={t('Type')}><Select value={editEvent.type ?? 'other'} onChange={(e) => setEditEvent({ ...editEvent, type: e.target.value as CalendarEvent['type'] })} options={['filming', 'publish', 'deadline', 'shopping', 'collab', 'other'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} /></Field>
            </div>
            <Field label={t('Related reel')}><Select value={editEvent.reelId ?? ''} onChange={(e) => setEditEvent({ ...editEvent, reelId: e.target.value || undefined })} options={[{ value: '', label: t('None') }, ...reels.map((r) => ({ value: r.id, label: r.title }))]} /></Field>
            <Field label={t('Notes')}><Textarea rows={3} value={editEvent.notes ?? ''} onChange={(e) => setEditEvent({ ...editEvent, notes: e.target.value })} /></Field>
            <Checkbox checked={!!editEvent.done} onChange={(v) => setEditEvent({ ...editEvent, done: v })} label={t('Done')} />
          </div>
        )}
      </Modal>
      <CreateReelModal open={!!newReelDate} onClose={() => setNewReelDate(null)} initialDate={newReelDate ?? undefined} />
    </div>
  )
}

function DayCell({ iso, dim, today, tall, label, onAdd, children }: { iso: string; dim: boolean; today: boolean; tall: boolean; label: string; onAdd: () => void; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: iso })
  return (
    <div ref={setNodeRef} className={cn('group min-h-[118px] border-r border-b border-line p-1.5 [&:nth-child(7n)]:border-r-0', tall && 'min-h-[420px]', dim && 'bg-paper/60', isOver && 'bg-sage-light/50')}>
      <div className="mb-1 flex items-center justify-between px-1">
        <span className={cn('num font-meta text-[12px] font-semibold', today ? 'flex size-6 items-center justify-center rounded-full bg-ink text-paper' : dim ? 'text-faint' : 'text-ink-2')}>{label}</span>
        <button onClick={onAdd} className="rounded p-0.5 text-faint opacity-0 group-hover:opacity-100 hover:text-ink focus:opacity-100" aria-label={t('Add on {date}', { date: fmtDate(iso) })}><Plus className="size-3.5" /></button>
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  )
}

function ItemChip({ item, onOpen }: { item: Item; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id })
  return (
    <button ref={setNodeRef} {...attributes} {...listeners} onClick={onOpen} style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined} className={cn('block w-full truncate rounded-md border px-1.5 py-1 text-left font-meta text-[11px] font-semibold', KIND_STYLE[item.kind], item.done && 'line-through opacity-60', isDragging && 'z-20 shadow-[var(--shadow-pop)]')} title={item.label}>
      {item.time && <span className="mr-1 opacity-70">{item.time}</span>}
      {item.label}
    </button>
  )
}

function Agenda({ items, onOpen }: { items: Item[]; onOpen: (i: Item) => void }) {
  const today = todayISO()
  const upcoming = items.filter((i) => i.date >= today && i.date <= format(addDays(new Date(), 60), 'yyyy-MM-dd')).sort((a, b) => a.date.localeCompare(b.date))
  const groups = new Map<string, Item[]>()
  for (const i of upcoming) groups.set(i.date, [...(groups.get(i.date) ?? []), i])
  if (upcoming.length === 0) return <EmptyState icon={<CalendarDays />} title={t('Nothing in the next 60 days')} description={t('Plan a reel or add an event.')} />
  return (
    <div className="space-y-6">
      {[...groups].map(([date, list]) => (
        <div key={date} className="grid gap-3 md:grid-cols-[160px_minmax(0,1fr)]">
          <div><div className="font-display text-[26px] leading-none">{fmtDate(date, 'd MMM')}</div><div className="eyebrow mt-1">{fmtDate(date, 'EEEE')}</div></div>
          <div className="space-y-2">
            {list.map((i) => (
              <button key={i.id} onClick={() => onOpen(i)} className="surface flex w-full items-center gap-3 p-3 text-left hover:border-line-strong">
                <span className={cn('rounded-md border px-2 py-0.5 font-meta text-[11px] font-bold', KIND_STYLE[i.kind])}>{i.kind === 'film' ? t('Film') : i.kind === 'publish' ? t('Publish') : i.kind === 'deadline' ? t('Deadline') : i.time ?? t('Event')}</span>
                <span className={cn('flex-1 text-[14px]', i.done && 'line-through opacity-60')}>{i.label}</span>
                {i.isDemo && <DemoBadge />}
                {i.reel && <Badge tone={STATUS_TONE[i.reel.status]}>{STATUS_LABEL[i.reel.status]}</Badge>}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function Board({ reels }: { reels: ReelProject[] }) {
  return (
    <div className="scrollbar-none -mx-2 flex gap-3 overflow-x-auto px-2 pb-4">
      {CONTENT_STATUSES.map((s) => <Column key={s} status={s} reels={reels.filter((r) => r.status === s)} />)}
    </div>
  )
}

function Column({ status, reels }: { status: ReelProject['status']; reels: ReelProject[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  return (
    <div ref={setNodeRef} className={cn('w-[230px] shrink-0 rounded-[16px] bg-paper-2/60 p-2.5 transition-colors', isOver && 'bg-sage-light')}>
      <div className="mb-2 flex items-center justify-between px-1"><Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge><span className="num font-meta text-[11.5px] text-muted">{reels.length}</span></div>
      <div className="min-h-[200px] space-y-2">{reels.map((r) => <BoardCard key={r.id} reel={r} />)}</div>
    </div>
  )
}

function BoardCard({ reel }: { reel: ReelProject }) {
  const nav = useNavigate()
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: `p-${reel.id}` })
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} onClick={() => nav(`/reels/${reel.id}`)} style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined} className={cn('surface cursor-grab p-3 active:cursor-grabbing', isDragging && 'z-20 shadow-[var(--shadow-pop)]')}>
      <div className="text-[13px] font-medium leading-snug">{reel.title}</div>
      <div className="mt-1 font-meta text-[11px] text-muted">{reel.publishDate ? t('Publish {date}', { date: fmtDate(reel.publishDate, 'd MMM') }) : t('No date')}</div>
      {reel.isDemo && <DemoBadge className="mt-1.5" />}
    </div>
  )
}
