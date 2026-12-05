import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Expand, ListChecks, Minimize, Pause, Play, RotateCcw, Thermometer, Timer, Volume2, X, Plus, Minus, Sun } from 'lucide-react'
import { Badge, Button, Drawer, IconButton } from '@/components/ui'
import { useRow, useSettings } from '@/data/store'
import { scaleRecipe } from '@/lib/recipe'
import { formatIngredientAmount } from '@/lib/units'
import { cn, duration, minutes } from '@/lib/utils'
import { useTimers } from '@/stores/timers'
import { useFullscreen, useWakeLock } from '@/hooks/useWakeLock'
import { toast } from '@/stores/ui'

export default function CookingMode() {
  const { id } = useParams()
  const recipe = useRow('recipes', id)
  const [params] = useSearchParams()
  const nav = useNavigate()
  const profile = useSettings('profile')
  const [servings, setServings] = useState<number | null>(Number(params.get('servings')) || null)
  const [step, setStep] = useState(-1) // -1 = mise en place
  const [done, setDone] = useState<Set<string>>(new Set())
  const [showIng, setShowIng] = useState(false)
  const timers = useTimers((s) => s.timers)
  const { add, start, pause, reset, remove } = useTimers.getState()
  const wake = useWakeLock(true)
  const fs = useFullscreen()
  const speech = typeof window !== 'undefined' && 'speechSynthesis' in window

  const scaled = useMemo(() => (recipe ? scaleRecipe(recipe, servings ?? recipe.servings) : undefined), [recipe, servings])
  const total = scaled?.steps.length ?? 0

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input,textarea')) return
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); setStep((s) => Math.min(total - 1, s + 1)) }
      if (e.key === 'ArrowLeft') setStep((s) => Math.max(-1, s - 1))
      if (e.key === 'Escape' && !document.fullscreenElement) nav(-1)
      if (e.key.toLowerCase() === 'i') setShowIng((v) => !v)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [total, nav])
  useEffect(() => () => { if (speech) window.speechSynthesis.cancel() }, [speech])

  if (recipe === undefined) return <div className="min-h-screen bg-paper" />
  if (!recipe || !scaled)
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-center">
        <div><h1 className="display text-[36px]">Recipe not found</h1><Link to="/recipes" className="link mt-3 inline-block">Back to recipes</Link></div>
      </div>
    )

  const s = step >= 0 ? scaled.steps[step] : undefined
  const fmt = (q: number | null, u: string) => formatIngredientAmount(q, u, profile.units)
  const relevant = s ? scaled.ingredients.filter((i) => s.text.toLowerCase().includes(i.name.toLowerCase().split(' ').slice(-1)[0])) : []
  const own = timers.filter((t) => t.source === recipe.id)

  const speak = (text: string) => {
    if (!speech) return toast.info('Read-aloud is not supported in this browser')
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = profile.contentLanguage === 'cs' ? 'cs-CZ' : 'en-US'
    window.speechSynthesis.speak(u)
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-3 sm:gap-3 sm:px-5 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <IconButton label="Exit cooking mode" onClick={() => nav(-1)}><X /></IconButton>
          <div className="min-w-0">
            <div className="eyebrow">Cooking assistant</div>
            <div className="truncate font-display text-[19px] leading-tight sm:text-[22px]">{recipe.title}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="mr-2 hidden items-center gap-1 rounded-full bg-paper-2 p-1 md:flex">
            <IconButton size="xs" label="Fewer servings" onClick={() => setServings(Math.max(1, (servings ?? recipe.servings) - 1))}><Minus /></IconButton>
            <span className="num px-1 font-meta text-[12.5px] font-semibold">{servings ?? recipe.servings} servings</span>
            <IconButton size="xs" label="More servings" onClick={() => setServings((servings ?? recipe.servings) + 1)}><Plus /></IconButton>
          </div>
          {wake.supported && <span className="hidden sm:inline-flex"><Badge tone={wake.active ? 'sage' : 'outline'} icon={<Sun />} title="Screen stays on while cooking">{wake.active ? 'Screen on' : 'Screen lock'}</Badge></span>}
          <Button size="sm" icon={<ListChecks />} onClick={() => setShowIng(true)} aria-label="Ingredients"><span className="hidden sm:inline">Ingredients</span></Button>
          {fs.supported && <IconButton label={fs.on ? 'Exit fullscreen' : 'Fullscreen'} onClick={fs.toggle}>{fs.on ? <Minimize /> : <Expand />}</IconButton>}
        </div>
      </header>

      <div className="h-1 bg-line"><motion.div className="h-full bg-sage" animate={{ width: `${((step + 1) / (total + 1)) * 100}%` }} /></div>

      <main className="flex flex-1 flex-col items-center justify-center px-6 py-10">
        <AnimatePresence mode="wait">
          {step === -1 ? (
            <motion.div key="mise" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="w-full max-w-[900px]">
              <div className="eyebrow mb-3">Before you start · mise en place</div>
              <h1 className="display mb-8 text-[52px] leading-none">Get everything ready.</h1>
              <ul className="grid gap-x-10 gap-y-1 md:grid-cols-2">
                {scaled.ingredients.map((i) => {
                  const on = done.has(i.id)
                  return (
                    <li key={i.id}>
                      <button className="flex w-full items-center gap-4 border-b border-line py-3 text-left" onClick={() => setDone((d) => { const n = new Set(d); if (on) n.delete(i.id); else n.add(i.id); return n })}>
                        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-sage bg-sage text-white' : 'border-line-strong')}>{on && <Check className="size-3.5" />}</span>
                        <span className={cn('num w-24 shrink-0 font-meta text-[16px] font-semibold text-sage-dark', on && 'opacity-40')}>{fmt(i.quantity, i.unit)}</span>
                        <span className={cn('text-[19px]', on && 'text-faint line-through')}>{i.name}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </motion.div>
          ) : s ? (
            <motion.div key={s.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }} className="w-full max-w-[960px]">
              <div className="eyebrow mb-4">Step {step + 1} of {total}</div>
              <p className="font-display text-[38px] leading-[1.18] md:text-[52px]">{s.text}</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                {s.tempC && <Badge tone="clay" icon={<Thermometer />} className="!text-[14px]">{s.tempC}°C</Badge>}
                {s.durationMin ? <Button size="lg" variant="accent" icon={<Timer />} onClick={() => add(`Step ${step + 1}: ${s.text.slice(0, 32)}…`, Math.round(s.durationMin! * 60), recipe.id)}>Start {minutes(s.durationMin)} timer</Button> : null}
                <Button size="lg" variant="ghost" icon={<Volume2 />} onClick={() => speak(s.text)}>Read aloud</Button>
              </div>
              {relevant.length > 0 && (
                <div className="mt-8 flex flex-wrap gap-2">
                  {relevant.map((i) => <span key={i.id} className="rounded-full bg-white px-3 py-1.5 text-[14px]"><b className="num font-meta text-sage-dark">{fmt(i.quantity, i.unit)}</b> {i.name}</span>)}
                </div>
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </main>

      {own.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2 px-6 pb-4">
          {own.map((t) => (
            <div key={t.id} className={cn('flex items-center gap-2 rounded-full border bg-white py-1.5 pr-1.5 pl-4', t.done ? 'animate-pulse border-clay' : 'border-line')}>
              <span className="max-w-[180px] truncate text-[12.5px] text-muted">{t.label}</span>
              <span className="num font-meta text-[18px] font-bold">{duration(t.remainingSec)}</span>
              {t.done ? <IconButton size="xs" label="Dismiss" onClick={() => remove(t.id)}><Check /></IconButton> : t.running ? <IconButton size="xs" label="Pause" onClick={() => pause(t.id)}><Pause /></IconButton> : <IconButton size="xs" label="Resume" onClick={() => start(t.id)}><Play /></IconButton>}
              <IconButton size="xs" label="Reset" onClick={() => reset(t.id)}><RotateCcw /></IconButton>
              <IconButton size="xs" label="Remove" onClick={() => remove(t.id)}><X /></IconButton>
            </div>
          ))}
        </div>
      )}

      <footer className="flex items-center justify-between gap-3 border-t border-line px-5 py-4 md:px-8">
        <Button size="lg" icon={<ArrowLeft />} disabled={step === -1} onClick={() => setStep((x) => Math.max(-1, x - 1))}>Back</Button>
        <div className="hidden gap-1.5 md:flex">
          {[-1, ...scaled.steps.map((_, i) => i)].map((i) => <button key={i} onClick={() => setStep(i)} className={cn('h-2 rounded-full transition-all', i === step ? 'w-8 bg-ink' : i < step ? 'w-2 bg-sage' : 'w-2 bg-line-strong')} aria-label={i === -1 ? 'Ingredients' : `Step ${i + 1}`} />)}
        </div>
        {step < total - 1 ? (
          <Button size="lg" variant="primary" iconRight={<ArrowRight />} onClick={() => setStep((x) => x + 1)}>{step === -1 ? 'Start cooking' : 'Next step'}</Button>
        ) : (
          <Button size="lg" variant="accent" icon={<Check />} onClick={() => { toast.success('Enjoy!', `${recipe.title} is done.`); nav(`/recipes/${recipe.id}`) }}>Finish</Button>
        )}
      </footer>

      <Drawer open={showIng} onClose={() => setShowIng(false)} title="Ingredients" eyebrow={`${servings ?? recipe.servings} servings`}>
        <ul className="divide-y divide-line">
          {scaled.ingredients.map((i) => <li key={i.id} className="flex gap-3 py-2.5 text-[15px]"><span className="num w-24 shrink-0 font-meta font-semibold text-sage-dark">{fmt(i.quantity, i.unit)}</span>{i.name}</li>)}
        </ul>
      </Drawer>
    </div>
  )
}
