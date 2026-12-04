import { AnimatePresence, motion } from 'motion/react'
import { Pause, Play, RotateCcw, Timer, X } from 'lucide-react'
import { useTimers } from '@/stores/timers'
import { cn, duration } from '@/lib/utils'

/** Floating, always-available kitchen timers. */
export function TimerDock({ className }: { className?: string }) {
  const { timers, start, pause, reset, remove } = useTimers()
  if (!timers.length) return null
  return (
    <div className={cn('no-print fixed bottom-4 left-4 z-[60] flex w-[260px] flex-col gap-2 lg:left-[calc(var(--sidebar,250px)+16px)]', className)}>
      <AnimatePresence initial={false}>
        {timers.map((t) => (
          <motion.div key={t.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className={cn('flex items-center gap-3 rounded-[14px] border p-2.5 pl-3 shadow-[var(--shadow-lift)] backdrop-blur', t.done ? 'animate-pulse border-clay bg-clay-light' : 'border-line bg-white/95')}>
            <Timer className={cn('size-4 shrink-0', t.done ? 'text-clay' : 'text-sage')} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-meta text-[11.5px] text-muted">{t.label}</div>
              <div className="num font-display text-[22px] leading-none">{t.done ? 'Done' : duration(t.remainingSec)}</div>
            </div>
            {!t.done && (t.running ? (
              <button onClick={() => pause(t.id)} className="rounded-md p-1.5 hover:bg-paper-2" aria-label="Pause timer"><Pause className="size-4" /></button>
            ) : (
              <button onClick={() => start(t.id)} className="rounded-md p-1.5 hover:bg-paper-2" aria-label="Start timer"><Play className="size-4" /></button>
            ))}
            <button onClick={() => reset(t.id)} className="rounded-md p-1.5 hover:bg-paper-2" aria-label="Reset timer"><RotateCcw className="size-3.5" /></button>
            <button onClick={() => remove(t.id)} className="rounded-md p-1.5 hover:bg-paper-2" aria-label="Remove timer"><X className="size-3.5" /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
