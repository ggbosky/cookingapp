/** Kitchen timers shared across Cooking Assistant, Filming Mode and recipe pages. Survive navigation. */
import { create } from 'zustand'
import { uid } from '@/lib/utils'

export interface KitchenTimer { id: string; label: string; totalSec: number; endsAt?: number; remainingSec: number; running: boolean; done: boolean; source?: string }

interface TimerState {
  timers: KitchenTimer[]
  add: (label: string, totalSec: number, source?: string, autostart?: boolean) => string
  start: (id: string) => void
  pause: (id: string) => void
  reset: (id: string) => void
  remove: (id: string) => void
  tick: () => KitchenTimer[]
}

export const useTimers = create<TimerState>((set, get) => ({
  timers: [],
  add: (label, totalSec, source, autostart = true) => {
    const id = uid('tmr')
    const t: KitchenTimer = { id, label, totalSec, remainingSec: totalSec, running: autostart, done: false, endsAt: autostart ? Date.now() + totalSec * 1000 : undefined, source }
    set({ timers: [...get().timers, t] })
    return id
  },
  start: (id) => set({ timers: get().timers.map((t) => (t.id === id && !t.done ? { ...t, running: true, endsAt: Date.now() + t.remainingSec * 1000 } : t)) }),
  pause: (id) => set({ timers: get().timers.map((t) => (t.id === id ? { ...t, running: false, endsAt: undefined } : t)) }),
  reset: (id) => set({ timers: get().timers.map((t) => (t.id === id ? { ...t, running: false, done: false, remainingSec: t.totalSec, endsAt: undefined } : t)) }),
  remove: (id) => set({ timers: get().timers.filter((t) => t.id !== id) }),
  tick: () => {
    const now = Date.now()
    const finished: KitchenTimer[] = []
    const timers = get().timers.map((t) => {
      if (!t.running || !t.endsAt) return t
      const rem = Math.max(0, Math.round((t.endsAt - now) / 1000))
      if (rem === 0) {
        const f = { ...t, remainingSec: 0, running: false, done: true, endsAt: undefined }
        finished.push(f)
        return f
      }
      return rem === t.remainingSec ? t : { ...t, remainingSec: rem }
    })
    if (timers.some((t, i) => t !== get().timers[i])) set({ timers })
    return finished
  },
}))

let audioCtx: AudioContext | undefined
export function chime() {
  try {
    audioCtx ||= new AudioContext()
    const ctx = audioCtx
    ;[0, 0.25, 0.5].forEach((d, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'sine'
      o.frequency.value = [880, 1046, 1318][i]
      g.gain.setValueAtTime(0.0001, ctx.currentTime + d)
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + d + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d + 0.5)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + d)
      o.stop(ctx.currentTime + d + 0.55)
    })
  } catch {
    /* audio not available */
  }
}
