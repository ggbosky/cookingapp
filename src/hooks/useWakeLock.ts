import { useEffect, useState } from 'react'

/** Keeps the screen awake while mounted (if the browser supports the Wake Lock API). */
export function useWakeLock(enabled = true) {
  const [active, setActive] = useState(false)
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  useEffect(() => {
    if (!enabled || !supported) return
    let lock: any
    let cancelled = false
    const acquire = async () => {
      try {
        lock = await (navigator as any).wakeLock.request('screen')
        if (cancelled) return lock.release()
        setActive(true)
        lock.addEventListener?.('release', () => setActive(false))
      } catch {
        setActive(false)
      }
    }
    acquire()
    const onVis = () => document.visibilityState === 'visible' && acquire()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVis)
      lock?.release?.().catch?.(() => {})
      setActive(false)
    }
  }, [enabled, supported])
  return { supported, active }
}

export function useFullscreen() {
  const [on, setOn] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const h = () => setOn(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', h)
    return () => document.removeEventListener('fullscreenchange', h)
  }, [])
  const toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      /* not allowed — ignore */
    }
  }
  return { on, toggle, supported: !!document.documentElement.requestFullscreen }
}
