import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Expand, Minimize, Pause, Play, RotateCcw, SkipForward, StickyNote, Timer, X, Lightbulb, Camera, Clapperboard, Sun } from 'lucide-react'
import { Badge, Button, Kbd, Textarea, Segmented, Modal } from '@/components/ui'
import { repo, useRow, useTable } from '@/data/store'
import type { Shot } from '@/data/schema'
import { shotlistStats, sortFilming, sortFinal } from '@/lib/filming'
import { cn, duration, labelize, nowIso } from '@/lib/utils'
import { useTimers } from '@/stores/timers'
import { useFullscreen, useWakeLock } from '@/hooks/useWakeLock'
import { toast } from '@/stores/ui'
import { t } from '@/i18n'

export default function FilmingMode() {
  const { id } = useParams()
  const reel = useRow('reels', id)
  const nav = useNavigate()
  const allShots = useTable('shots')
  const shots = useMemo(() => allShots.filter((s) => s.reelId === id), [allShots, id])
  const recipe = useRow('recipes', reel?.recipeId)
  const [order, setOrder] = useState<'filming' | 'final'>('filming')
  const list = useMemo(() => (order === 'filming' ? sortFilming(shots) : sortFinal(shots)), [shots, order])
  const [idx, setIdx] = useState(0)
  const [running, setRunning] = useState(true)
  const [elapsed, setElapsed] = useState(0)
  const [noteOpen, setNoteOpen] = useState(false)
  const [summary, setSummary] = useState(false)
  const [note, setNote] = useState('')
  const addTimer = useTimers((s) => s.add)
  const fs = useFullscreen()
  const wake = useWakeLock(true)
  const st = shotlistStats(shots)

  // restore elapsed + first open shot
  const init = useRef(false)
  useEffect(() => {
    if (!reel || init.current || shots.length === 0) return
    init.current = true
    setElapsed(reel.filmingElapsedSec ?? 0)
    const first = sortFilming(shots).findIndex((s) => s.status === 'todo' || s.status === 'retake')
    setIdx(first >= 0 ? first : 0)
    if (reel.status !== 'filming' && reel.status !== 'published' && reel.status !== 'editing') repo.update('reels', reel.id, { status: 'filming' })
  }, [reel, shots])

  // timer
  useEffect(() => {
    if (!running) return
    const tt = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => clearInterval(tt)
  }, [running])
  // autosave elapsed every 10s and on unmount
  const elapsedRef = useRef(elapsed)
  elapsedRef.current = elapsed
  useEffect(() => {
    if (!id) return
    const tt = setInterval(() => repo.update('reels', id, { filmingElapsedSec: elapsedRef.current }).catch(() => {}), 10000)
    return () => { clearInterval(tt); repo.update('reels', id, { filmingElapsedSec: elapsedRef.current }).catch(() => {}) }
  }, [id])

  const cur: Shot | undefined = list[Math.min(idx, list.length - 1)]
  useEffect(() => setNote(cur?.takeNote ?? ''), [cur?.id])

  const next = () => {
    const after = list.findIndex((s, i) => i > idx && (s.status === 'todo' || s.status === 'retake'))
    if (after >= 0) setIdx(after)
    else if (list.every((s) => s.status !== 'todo' && s.status !== 'retake')) setSummary(true)
    else setIdx((i) => Math.min(list.length - 1, i + 1))
  }
  const mark = async (status: Shot['status']) => {
    if (!cur) return
    await repo.update('shots', cur.id, { status, doneAt: status === 'done' ? nowIso() : cur.doneAt, takeNote: note })
    if (status !== 'retake') setTimeout(next, 120)
    else toast.info(t('Marked for retake'), t('It stays in the list — come back to it later.'))
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input,textarea') || noteOpen || summary) return
      const k = e.key.toLowerCase()
      if (k === ' ' || k === 'enter') { e.preventDefault(); mark('done') }
      else if (k === 'r') mark('retake')
      else if (k === 's') mark('skipped')
      else if (k === 'arrowright') setIdx((i) => Math.min(list.length - 1, i + 1))
      else if (k === 'arrowleft') setIdx((i) => Math.max(0, i - 1))
      else if (k === 'o') setOrder((o) => (o === 'filming' ? 'final' : 'filming'))
      else if (k === 'f') fs.toggle()
      else if (k === 'n') { e.preventDefault(); setNoteOpen(true) }
      else if (k === 'p') setRunning((r) => !r)
      else if (k === 'escape' && !document.fullscreenElement) nav(`/reels/${id}?tab=shotlist`)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })

  if (reel === undefined) return <div className="min-h-screen bg-ink" />
  if (!reel) return <div className="flex min-h-screen items-center justify-center bg-ink text-paper"><div className="text-center"><h1 className="display text-[36px]">{t('Reel not found')}</h1><Link to="/reels" className="mt-3 inline-block underline">{t('Back to reels')}</Link></div></div>
  if (shots.length === 0)
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink p-8 text-center text-paper">
        <div><h1 className="display text-[40px]">{t('No shots to film yet.')}</h1><p className="mt-2 text-paper/60">{t('Generate or add a shotlist first.')}</p><Button className="mt-5" onClick={() => nav(`/reels/${reel.id}?tab=shotlist`)}>{t('Open shotlist')}</Button></div>
      </div>
    )

  const finishedCount = shots.filter((s) => s.status === 'done').length
  return (
    <div className="flex min-h-screen flex-col bg-[#1c1b17] text-paper select-none">
      <header className="flex items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-5 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={() => nav(`/reels/${reel.id}?tab=shotlist`)} className="rounded-full p-2 text-paper/60 hover:bg-white/10 hover:text-paper" aria-label={t('Exit filming mode')}><X className="size-5" /></button>
          <div className="min-w-0"><div className="font-meta text-[10.5px] font-bold tracking-[0.14em] text-paper/45 uppercase">{t('Filming mode')}</div><div className="truncate font-display text-[19px] sm:text-[22px]">{reel.title}</div></div>
        </div>
        <div className="flex items-center gap-2">
          {wake.active && <span className="hidden items-center gap-1 font-meta text-[11px] text-paper/50 md:flex"><Sun className="size-3" />{t('screen on')}</span>}
          <div className="flex items-center gap-2 rounded-full bg-white/8 py-1 pr-1 pl-3.5">
            <span className="num font-meta text-[18px] font-bold tabular-nums">{duration(elapsed)}</span>
            <button onClick={() => setRunning((r) => !r)} className="rounded-full p-1.5 hover:bg-white/10" aria-label={running ? t('Pause session timer') : t('Resume session timer')}>{running ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
          </div>
          <button onClick={() => setOrder(order === 'filming' ? 'final' : 'filming')} className="rounded-full bg-white/10 px-3 py-1.5 font-meta text-[11px] font-semibold text-paper/80 md:hidden" aria-label={t('Switch shot order')}>{order === 'filming' ? t('Filming order') : t('Final order')}</button>
          <div className="hidden md:block"><Segmented size="sm" value={order} onChange={setOrder} options={[{ value: 'filming', label: t('Filming order') }, { value: 'final', label: t('Final order') }]} className="!bg-white/10 [&_button]:!text-paper/70 [&_[aria-selected=true]]:!text-ink" /></div>
          {fs.supported && <button onClick={fs.toggle} className="rounded-full p-2 text-paper/70 hover:bg-white/10" aria-label={t('Toggle fullscreen')}>{fs.on ? <Minimize className="size-5" /> : <Expand className="size-5" />}</button>}
        </div>
      </header>
      <div className="mx-5 h-1.5 overflow-hidden rounded-full bg-white/10 md:mx-8"><motion.div className="h-full bg-sage" animate={{ width: `${(finishedCount / Math.max(1, shots.length - st.skipped)) * 100}%` }} /></div>
      <div className="mx-5 mt-2 flex justify-between font-meta text-[12px] text-paper/50 md:mx-8"><span>{t('Shot {0} of {length}', { '0': idx + 1, length: list.length })}</span><span>{t('{finishedCount} done · {retake} retake · {0} to go', { finishedCount: finishedCount, retake: st.retake, '0': st.todo - st.retake })}</span></div>

      <main className="grid flex-1 gap-8 px-5 py-8 md:px-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <AnimatePresence mode="wait">
          {cur && (
            <motion.section key={cur.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.22 }} className="flex flex-col">
              <div className="mb-4 flex flex-wrap gap-2">
                <Pill>{labelize(cur.phase)}</Pill>
                <Pill>{t('Setup: {setup}', { setup: cur.setup })}</Pill>
                {cur.status === 'done' && <Pill tone="sage">{t('Done')}</Pill>}
                {cur.status === 'retake' && <Pill tone="clay">{t('Retake')}</Pill>}
                {cur.status === 'skipped' && <Pill>{t('Skipped')}</Pill>}
              </div>
              <h1 className="font-display text-[56px] leading-[0.98] md:text-[76px]">{cur.title}</h1>
              {cur.description && <p className="mt-5 max-w-[780px] text-[22px] leading-snug text-paper/80">{cur.description}</p>}
              <div className="mt-8 grid max-w-[780px] grid-cols-2 gap-3 md:grid-cols-5">
                <Spec label={t('Angle')} value={labelize(cur.angle)} />
                <Spec label={t('Shot')} value={labelize(cur.shotType)} />
                <Spec label={t('Move')} value={labelize(cur.movement)} />
                <Spec label={t('Length')} value={`${cur.durationSec} s`} />
                <Spec label={t('Frame rate')} value={`${cur.fps} fps`} />
              </div>
              {cur.instructions && <p className="mt-6 flex max-w-[780px] gap-2 text-[17px] text-paper/75"><Lightbulb className="mt-1 size-5 shrink-0 text-honey" />{cur.instructions}</p>}
              {cur.lighting && <p className="mt-2 max-w-[780px] text-[14px] text-paper/50">{t('Light: {lighting}', { lighting: cur.lighting })}</p>}
              {note && <p className="mt-3 text-[15px] text-clay">{t('Note: {note}', { note: note })}</p>}
              <div className="mt-auto flex flex-wrap gap-3 pt-10">
                <BigBtn tone="sage" onClick={() => mark('done')} icon={<Check />} label={t('Done')} k={t('Space')} />
                <BigBtn tone="clay" onClick={() => mark('retake')} icon={<RotateCcw />} label={t('Retake')} k="R" />
                <BigBtn onClick={() => mark('skipped')} icon={<SkipForward />} label={t('Skip')} k="S" />
                <BigBtn onClick={() => setNoteOpen(true)} icon={<StickyNote />} label={t('Note')} k="N" />
                <BigBtn onClick={() => addTimer(t('Shot: {title}', { title: cur.title }), Math.max(3, cur.durationSec + 3), reel.id)} icon={<Timer />} label={t('{n} s timer', { n: cur.durationSec + 3 })} />
              </div>
            </motion.section>
          )}
        </AnimatePresence>
        <aside className="hidden min-h-0 flex-col lg:flex">
          <div className="mb-2 font-meta text-[10.5px] font-bold tracking-[0.14em] text-paper/45 uppercase">{t('Up next')}</div>
          <ol className="scrollbar-none max-h-[calc(100vh-240px)] space-y-1 overflow-y-auto">
            {list.map((s, i) => (
              <li key={s.id}>
                <button onClick={() => setIdx(i)} className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors', i === idx ? 'bg-white/12' : 'hover:bg-white/6')}>
                  <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full font-meta text-[11px] font-bold', s.status === 'done' ? 'bg-sage text-white' : s.status === 'retake' ? 'bg-clay text-white' : s.status === 'skipped' ? 'bg-white/10 text-paper/40' : 'border border-white/25 text-paper/70')}>{s.status === 'done' ? <Check className="size-3.5" /> : i + 1}</span>
                  <span className={cn('min-w-0 flex-1 truncate text-[14px]', s.status === 'done' && 'text-paper/45', s.status === 'skipped' && 'text-paper/35 line-through')}>{s.title}</span>
                  <span className="font-meta text-[11px] text-paper/40">{labelize(s.angle)}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-auto pt-4 font-meta text-[11px] leading-relaxed text-paper/40">
            <Kbd className="!bg-white/10 !text-paper">Space</Kbd> {t('done')} · <Kbd className="!bg-white/10 !text-paper">R</Kbd> {t('retake')} · <Kbd className="!bg-white/10 !text-paper">S</Kbd> {t('skip')} · <Kbd className="!bg-white/10 !text-paper">←</Kbd><Kbd className="!bg-white/10 !text-paper">→</Kbd> {t('navigate')} · <Kbd className="!bg-white/10 !text-paper">O</Kbd> {t('order')} · <Kbd className="!bg-white/10 !text-paper">F</Kbd> {t('fullscreen')} · <Kbd className="!bg-white/10 !text-paper">P</Kbd> {t('pause')}</div>
        </aside>
      </main>
      <footer className="flex items-center justify-between px-5 pb-5 md:px-8">
        <button className="flex items-center gap-2 rounded-full px-4 py-2.5 text-paper/70 hover:bg-white/10" onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0}><ArrowLeft className="size-4" />{t('Previous')}</button>
        <button className="rounded-full bg-white/10 px-5 py-2.5 font-meta text-[13px] font-semibold hover:bg-white/15" onClick={() => setSummary(true)}>{t('Finish session')}</button>
        <button className="flex items-center gap-2 rounded-full px-4 py-2.5 text-paper/70 hover:bg-white/10" onClick={() => setIdx((i) => Math.min(list.length - 1, i + 1))} disabled={idx >= list.length - 1}>{t('Next')}<ArrowRight className="size-4" /></button>
      </footer>

      <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title={t('Take note')} size="sm" footer={<><Button variant="ghost" onClick={() => setNoteOpen(false)}>{t('Cancel')}</Button><Button variant="primary" onClick={async () => { if (cur) await repo.update('shots', cur.id, { takeNote: note }); setNoteOpen(false) }}>{t('Save note')}</Button></>}>
        <Textarea autoFocus rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('e.g. 2nd take is the best, focus slightly soft on 1st')} />
      </Modal>
      <Modal open={summary} onClose={() => setSummary(false)} eyebrow={t('Session summary')} title={st.todo === 0 ? t('That’s a wrap.') : t('Session paused.')} size="md"
        footer={<><Button variant="ghost" onClick={() => setSummary(false)}>{t('Keep filming')}</Button><Button icon={<Camera />} onClick={() => nav(`/reels/${reel.id}?tab=footage`)}>{t('Import footage')}</Button><Button variant="primary" icon={<Clapperboard />} onClick={async () => { await repo.update('reels', reel.id, { status: 'editing', filmingElapsedSec: elapsed }); nav(`/video/${reel.id}`) }}>{t('Continue to Video Studio')}</Button></>}>
        <div className="grid grid-cols-4 gap-3 text-center">
          <Sum label={t('Done')} value={st.done} /><Sum label={t('Retakes')} value={st.retake} /><Sum label={t('Skipped')} value={st.skipped} /><Sum label={t('Time')} value={duration(elapsed)} />
        </div>
        {st.retake > 0 && <div className="mt-5"><div className="eyebrow mb-2">{t('To reshoot')}</div><ul className="space-y-1 text-[13px]">{shots.filter((s) => s.status === 'retake').map((s) => <li key={s.id}>• {s.title}{s.takeNote ? <span className="text-muted"> — {s.takeNote}</span> : null}</li>)}</ul></div>}
        {recipe && <p className="mt-5 text-[12.5px] text-muted">{t('Next: import your clips, tag them per shot, then assemble and export the 9:16 video in Video Studio.')}</p>}
        <Badge tone="outline" className="mt-4">{t('Progress is saved automatically')}</Badge>
      </Modal>
    </div>
  )
}

function Pill({ children, tone }: { children: React.ReactNode; tone?: 'sage' | 'clay' }) {
  return <span className={cn('rounded-full px-3 py-1 font-meta text-[12px] font-semibold', tone === 'sage' ? 'bg-sage text-white' : tone === 'clay' ? 'bg-clay text-white' : 'bg-white/10 text-paper/75')}>{children}</span>
}
function Spec({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-white/6 px-4 py-3"><div className="font-meta text-[10px] font-bold tracking-[0.14em] text-paper/45 uppercase">{label}</div><div className="mt-1 text-[18px] font-semibold">{value}</div></div>
}
function BigBtn({ onClick, icon, label, k, tone }: { onClick: () => void; icon: React.ReactNode; label: string; k?: string; tone?: 'sage' | 'clay' }) {
  return (
    <button onClick={onClick} className={cn('flex h-16 items-center gap-3 rounded-2xl px-6 font-meta text-[16px] font-bold transition-transform active:scale-95 [&>svg]:size-5', tone === 'sage' ? 'bg-sage text-white hover:bg-sage-dark' : tone === 'clay' ? 'bg-clay text-white hover:brightness-95' : 'bg-white/10 text-paper hover:bg-white/15')}>
      {icon}{label}{k && <span className="rounded-md bg-black/20 px-1.5 py-0.5 text-[11px] opacity-80">{k}</span>}
    </button>
  )
}
function Sum({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="rounded-xl bg-paper-2 p-3"><div className="num font-display text-[28px] leading-none">{value}</div><div className="eyebrow mt-1">{label}</div></div>
}
