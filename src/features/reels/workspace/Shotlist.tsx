import { useMemo, useState } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Camera, Check, GripVertical, Pencil, Plus, RefreshCw, RotateCcw, SkipForward, Trash2, Wand2, Info } from 'lucide-react'
import { Badge, Button, Card, Drawer, EmptyState, Field, IconButton, Input, NumberInput, Segmented, Select, Textarea, Progress } from '@/components/ui'
import { repo } from '@/data/store'
import { CAMERA_ANGLES, CAMERA_MOVES, SHOT_PHASES, SHOT_TYPES, type Recipe, type ReelProject, type Shot } from '@/data/schema'
import { computeFilmingOrder, setupChanges, shotlistStats, sortFilming, sortFinal } from '@/lib/filming'
import { cn, duration, labelize, nowIso } from '@/lib/utils'
import { generateForReel, optimizeFilmingOrder, reorderShots } from '@/services/reels'
import { attempt, confirmDialog, toast } from '@/stores/ui'
import { useNavigate } from 'react-router'

export function ShotlistTab({ reel, shots, recipe }: { reel: ReelProject; shots: Shot[]; recipe?: Recipe }) {
  const nav = useNavigate()
  const [order, setOrder] = useState<'final' | 'filming'>('final')
  const [edit, setEdit] = useState<Shot | null>(null)
  const [busy, setBusy] = useState(false)
  const sorted = useMemo(() => (order === 'final' ? sortFinal(shots) : sortFilming(shots)), [shots, order])
  const reasons = useMemo(() => new Map(computeFilmingOrder(shots).map((o) => [o.id, o.reason])), [shots])
  const st = shotlistStats(shots)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const from = sorted.findIndex((s) => s.id === e.active.id)
    const to = sorted.findIndex((s) => s.id === e.over!.id)
    reorderShots(arrayMove(sorted, from, to), order === 'final' ? 'finalOrder' : 'filmingOrder')
  }

  const setStatus = (s: Shot, status: Shot['status']) => repo.update('shots', s.id, { status: s.status === status ? 'todo' : status, doneAt: status === 'done' && s.status !== 'done' ? nowIso() : undefined })

  const addShot = async () => {
    const n = shots.length
    const s = await repo.create('shots', { reelId: reel.id, title: 'Custom shot', description: '', angle: '45-degree', shotType: 'close-up', movement: 'static', durationSec: 2, fps: 30, lighting: '', instructions: '', note: '', phase: 'prep', setup: 'counter · 45°', finalOrder: n, filmingOrder: n, status: 'todo', takeNote: '' })
    setEdit(s)
  }

  const regenerate = async () => {
    if (!recipe) return toast.error('Link a recipe first', 'Shotlists are generated from the recipe’s steps.')
    if (shots.length && !(await confirmDialog({ title: 'Regenerate the shotlist?', description: `All ${shots.length} shots — including statuses, notes and custom shots — will be replaced.`, confirmLabel: 'Regenerate', tone: 'danger' }))) return
    setBusy(true)
    const res = await attempt(() => generateForReel(reel, recipe, { shots: true }), 'Could not generate shotlist')
    setBusy(false)
    if (res) toast.success('Shotlist generated', res.provider)
  }

  if (shots.length === 0)
    return (
      <EmptyState
        icon={<Camera />}
        title="No shots yet"
        description={recipe ? `Generate a shotlist built from the steps of “${recipe.title}”, or add shots manually.` : 'Link a recipe in Overview to generate a recipe-specific shotlist, or add shots manually.'}
        action={<>{recipe && <Button variant="primary" icon={<Wand2 />} loading={busy} onClick={regenerate}>Generate shotlist</Button>}<Button icon={<Plus />} onClick={addShot}>Add shot</Button></>}
      />
    )

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented value={order} onChange={setOrder} options={[{ value: 'final', label: 'Final video order' }, { value: 'filming', label: 'Filming order' }]} />
        {order === 'filming' && <Button size="sm" icon={<Wand2 />} onClick={() => attempt(async () => { await optimizeFilmingOrder(reel.id); toast.success('Filming order optimised', 'Grouped by setup and angle so you change camera position less.') })}>Optimise order</Button>}
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="ghost" icon={<RefreshCw />} loading={busy} onClick={regenerate}>Regenerate</Button>
          <Button size="sm" icon={<Plus />} onClick={addShot}>Add shot</Button>
          <Button size="sm" variant="primary" icon={<Camera />} onClick={() => nav(`/filming/${reel.id}`)}>Filming mode</Button>
        </div>
      </div>
      <Card className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-5">
        <Mini label="Shots" value={st.total} />
        <Mini label="Done" value={`${st.done}/${st.total - st.skipped}`} />
        <Mini label="Retakes" value={st.retake} />
        <Mini label="Raw length" value={duration(st.seconds)} />
        <Mini label="Setup changes" value={setupChanges(order === 'filming' ? sorted : sortFilming(shots))} hint="in filming order" />
        <Progress className="col-span-full" value={st.progress * 100} />
      </Card>
      {order === 'filming' && <p className="mb-3 flex items-center gap-1.5 text-[12px] text-muted"><Info className="size-3.5" />Filming order groups shots by setup and camera angle. Drag to adjust; the final video order is not affected.</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={sorted.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <ol className="space-y-2">
            {sorted.map((s, i) => {
              const newSetup = order === 'filming' && (i === 0 || sorted[i - 1].setup !== s.setup)
              return (
                <div key={s.id}>
                  {newSetup && <div className="mt-4 mb-1.5 flex items-center gap-2 font-meta text-[11px] font-bold tracking-wide text-sage-dark uppercase"><span className="h-px w-4 bg-sage" />Setup: {s.setup}</div>}
                  <ShotRow s={s} index={i} reason={order === 'filming' ? reasons.get(s.id) : undefined} onEdit={() => setEdit(s)} onStatus={(st) => setStatus(s, st)} />
                </div>
              )
            })}
          </ol>
        </SortableContext>
      </DndContext>
      <ShotEditor shot={edit} onClose={() => setEdit(null)} />
    </div>
  )
}

function Mini({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return <div><div className="eyebrow">{label}</div><div className="num mt-1 font-display text-[26px] leading-none">{value}</div>{hint && <div className="mt-0.5 font-meta text-[10.5px] text-muted">{hint}</div>}</div>
}

function ShotRow({ s, index, reason, onEdit, onStatus }: { s: Shot; index: number; reason?: string; onEdit: () => void; onStatus: (st: Shot['status']) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: s.id })
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn('surface flex items-start gap-3 p-3.5', isDragging && 'z-10 shadow-[var(--shadow-pop)]', s.status === 'done' && 'bg-sage-light/40', s.status === 'skipped' && 'opacity-50')}>
      <button {...attributes} {...listeners} className="mt-1 cursor-grab touch-none text-faint hover:text-ink active:cursor-grabbing" aria-label="Drag to reorder"><GripVertical className="size-4" /></button>
      <span className="num mt-0.5 w-6 font-display text-[22px] leading-none text-sage">{index + 1}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('text-[14px] font-semibold', s.status === 'done' && 'line-through decoration-sage')}>{s.title}</span>
          <Badge tone="outline">{labelize(s.phase)}</Badge>
          {s.status === 'retake' && <Badge tone="clay">Retake</Badge>}
        </div>
        {s.description && <p className="mt-0.5 text-[13px] leading-snug text-ink-2">{s.description}</p>}
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 font-meta text-[11.5px] text-muted">
          <span>{labelize(s.angle)}</span><span>{labelize(s.shotType)}</span><span>{labelize(s.movement)}</span><span>{s.durationSec}s</span><span>{s.fps} fps</span>
        </div>
        {s.instructions && <p className="mt-1.5 text-[12.5px] text-muted"><b className="font-semibold text-ink-2">Tip:</b> {s.instructions}</p>}
        {s.takeNote && <p className="mt-1 text-[12.5px] text-clay"><b>Take note:</b> {s.takeNote}</p>}
        {reason && <p className="mt-1 font-meta text-[11px] text-sage-dark">↳ {reason}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <IconButton size="sm" label={s.status === 'done' ? 'Mark as to do' : 'Mark done'} variant={s.status === 'done' ? 'accent' : 'ghost'} onClick={() => onStatus('done')}><Check /></IconButton>
        <IconButton size="sm" label="Needs retake" variant="ghost" className={s.status === 'retake' ? '!text-clay' : ''} onClick={() => onStatus('retake')}><RotateCcw /></IconButton>
        <IconButton size="sm" label="Skip" variant="ghost" className={s.status === 'skipped' ? '!text-ink' : ''} onClick={() => onStatus('skipped')}><SkipForward /></IconButton>
        <IconButton size="sm" label="Edit shot" variant="ghost" onClick={onEdit}><Pencil /></IconButton>
      </div>
    </li>
  )
}

function ShotEditor({ shot, onClose }: { shot: Shot | null; onClose: () => void }) {
  const [s, setS] = useState<Shot | null>(shot)
  const [key, setKey] = useState<string | undefined>()
  if (shot && shot.id !== key) { setS(shot); setKey(shot.id) }
  if (!shot && key) { setKey(undefined) }
  const set = <K extends keyof Shot>(k: K, v: Shot[K]) => setS((x) => (x ? { ...x, [k]: v } : x))
  const save = async () => { if (!s) return; if (!s.title.trim()) return toast.error('Title is required'); await repo.put('shots', s); onClose() }
  const remove = async () => { if (!s) return; if (await confirmDialog({ title: 'Delete this shot?', confirmLabel: 'Delete', tone: 'danger' })) { await repo.remove('shots', s.id); onClose() } }
  return (
    <Drawer open={!!shot} onClose={onClose} title="Edit shot" width={480} footer={<div className="flex w-full justify-between"><Button variant="ghost" icon={<Trash2 />} onClick={remove}>Delete</Button><div className="flex gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save</Button></div></div>}>
      {s && (
        <div className="grid gap-4">
          <Field label="Title" required><Input value={s.title} onChange={(e) => set('title', e.target.value)} /></Field>
          <Field label="What happens"><Textarea rows={3} value={s.description} onChange={(e) => set('description', e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phase"><Select value={s.phase} onChange={(e) => set('phase', e.target.value as Shot['phase'])} options={SHOT_PHASES.map((v) => ({ value: v, label: labelize(v) }))} /></Field>
            <Field label="Camera angle"><Select value={s.angle} onChange={(e) => set('angle', e.target.value as Shot['angle'])} options={CAMERA_ANGLES.map((v) => ({ value: v, label: labelize(v) }))} /></Field>
            <Field label="Shot type"><Select value={s.shotType} onChange={(e) => set('shotType', e.target.value as Shot['shotType'])} options={SHOT_TYPES.map((v) => ({ value: v, label: labelize(v) }))} /></Field>
            <Field label="Movement"><Select value={s.movement} onChange={(e) => set('movement', e.target.value as Shot['movement'])} options={CAMERA_MOVES.map((v) => ({ value: v, label: labelize(v) }))} /></Field>
            <Field label="Duration"><NumberInput value={s.durationSec} onChange={(v) => set('durationSec', v ?? 1)} suffix="s" min={0.5} step={0.5} /></Field>
            <Field label="Frame rate"><Select value={String(s.fps)} onChange={(e) => set('fps', Number(e.target.value))} options={['24', '30', '60', '120', '240'].map((v) => ({ value: v, label: `${v} fps` }))} /></Field>
          </div>
          <Field label="Setup / location" hint="Shots with the same setup are grouped in filming order."><Input value={s.setup} onChange={(e) => set('setup', e.target.value)} placeholder="e.g. counter · top-down" /></Field>
          <Field label="Lighting"><Input value={s.lighting} onChange={(e) => set('lighting', e.target.value)} /></Field>
          <Field label="Instructions"><Textarea rows={2} value={s.instructions} onChange={(e) => set('instructions', e.target.value)} /></Field>
          <Field label="Note"><Textarea rows={2} value={s.note} onChange={(e) => set('note', e.target.value)} /></Field>
          <Field label="Take note"><Input value={s.takeNote} onChange={(e) => set('takeNote', e.target.value)} placeholder="e.g. focus missed — reshoot" /></Field>
        </div>
      )}
    </Drawer>
  )
}

