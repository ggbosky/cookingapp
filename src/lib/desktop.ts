import { useEffect, useState } from 'react'
import { staticUrl } from '@/data/storage/files'

/** True inside the Windows desktop app (the shell adds this to the user agent). */
export const isDesktopApp = typeof navigator !== 'undefined' && /CookflowDesktop\//.test(navigator.userAgent)
export const desktopVersion = isDesktopApp ? navigator.userAgent.match(/CookflowDesktop\/(\S+)/)?.[1] : undefined

export interface DesktopBuild { version: string; platform: string; arch: string; file: string; size?: number; builtAt: string; url: string }

let cached: Promise<DesktopBuild | null> | null = null

/** Reads download/desktop.json next to the site. Null when no desktop build is published (e.g. in dev). */
function loadBuild(): Promise<DesktopBuild | null> {
  if (isDesktopApp) return Promise.resolve(null)
  cached ??= fetch(staticUrl('download/desktop.json'), { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => (j && typeof j.file === 'string' && /^[\w.-]+\.zip$/.test(j.file) ? { ...j, url: staticUrl('download/' + j.file) } : null))
    .catch(() => null)
  return cached
}

export function useDesktopBuild() {
  const [build, setBuild] = useState<DesktopBuild | null>(null)
  useEffect(() => {
    let alive = true
    void loadBuild().then((b) => alive && setBuild(b))
    return () => {
      alive = false
    }
  }, [])
  return build
}
