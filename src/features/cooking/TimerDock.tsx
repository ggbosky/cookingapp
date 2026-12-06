import { AnimatePresence, motion } from 'motion/react'
import { Pause, Play, RotateCcw, Timer, X } from 'lucide-react'
import { useTimers } from '@/stores/timers'
import { cn, duration } from '@/lib/utils'
import { t } from '@/i18n'

/** Floating, always-available kitchen timers. */

export function TimerDock({ className }: { className?: string }) {
  const { timers, start, pause, reset, remove } = useTimers()
  if (!timers.length) return null
  return (
    <div className={cn('no-print fixed bottom-4 left-4 z-[60] flex w-[260px] flex-col gap-2 lg:left-[calc(var(--sidebar,250px)+16px)]', className)}>
      <AnimatePresence initial={false}>
        {timers.map((tt) => (
          <motion.div key={tt.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className={cn('flex items-center gap-3 rounded-[14px] border p-2.5 pl-3 shadow-[var(--shadow-lift)] backdrop-blur', tt.done ? 'animate-pulse border-clay bg-clay-light' : 'border-line bg-white/95')}>
            <Timer className={cn('size-4 shrink-0', tt.done ? 'text-clay' : 'text-sage')} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-meta text-[11.5px] text-muted">{tt.label}</div>
              <div className="num font-display text-[22px] leading-none">{tt.done ? t('Done') : duration(tt.remainingSec)}</div>
            </div>
            {!tt.done && (tt.running ? (
              <button onClick={() => pause(tt.id)} className="rounded-md p-1.5 hover:bg-paper-2" aria-label={t('Pause timer')}><Pause className="size-4" /></button>
            ) : (
              <button onClick={() => start(tt.id)} className="rounded-md p-1.5 hover:bg-paper-2" aria-label={t('Start timer')}><Play className="size-4" /></button>
            ))}
            <button onClick={() => reset(tt.id)} className="rounded-md p-1.5 hover:bg-paper-2" aria-label={t('Reset timer')}><RotateCcw className="size-3.5" /></button>
            <button onClick={() => remove(tt.id)} className="rounded-md p-1.5 hover:bg-paper-2" aria-label={t('Remove timer')}><X className="size-3.5" /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
