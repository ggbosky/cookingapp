import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { Button, Kbd, Modal } from '@/components/ui'
import { getSettings, saveSettings } from '@/data/store'
import { useUI } from '@/stores/ui'
import { chime, useTimers } from '@/stores/timers'
import { toast } from '@/stores/ui'
import { cn } from '@/lib/utils'
import { ALL_NAV } from './nav'
import { SidebarNav, Logo } from './Sidebar'
import { t } from '@/i18n'

export function Toaster() {
  const toasts = useUI((s) => s.toasts)
  const dismiss = useUI((s) => s.dismissToast)
  return (
    <div className="no-print pointer-events-none fixed right-4 bottom-4 z-[100] flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((tt) => {
          const Icon = tt.tone === 'success' ? CheckCircle2 : tt.tone === 'error' ? XCircle : tt.tone === 'warning' ? AlertTriangle : Info
          return (
            <motion.div key={tt.id} layout initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 40 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }} className="pointer-events-auto flex items-start gap-3 rounded-[14px] border border-line bg-white p-3.5 shadow-[var(--shadow-lift)]">
              <Icon className={cn('mt-0.5 size-[18px] shrink-0', tt.tone === 'success' ? 'text-sage' : tt.tone === 'error' ? 'text-rose' : tt.tone === 'warning' ? 'text-honey' : 'text-sky')} />
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-semibold">{tt.title}</div>
                {tt.description && <div className="mt-0.5 text-[12.5px] leading-snug break-words text-muted">{tt.description}</div>}
                {tt.action && (
                  <button onClick={() => { tt.action!.onClick(); dismiss(tt.id) }} className="mt-1.5 font-meta text-[12px] font-bold text-sage-dark hover:underline">
                    {tt.action.label}
                  </button>
                )}
              </div>
              <button onClick={() => dismiss(tt.id)} className="rounded p-0.5 text-faint hover:text-ink" aria-label={t('Dismiss')}>
                <X className="size-3.5" />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

export function ConfirmHost() {
  const c = useUI((s) => s.confirm)
  return (
    <Modal
      open={!!c}
      onClose={() => c?.resolve(false)}
      size="sm"
      title={c?.title}
      description={c?.description}
      footer={
        <>
          <Button variant="ghost" onClick={() => c?.resolve(false)}>{t('Cancel')}</Button>
          <Button autoFocus variant={c?.tone === 'danger' ? 'danger' : 'primary'} className={c?.tone === 'danger' ? '!bg-rose !text-white hover:!bg-rose/90' : ''} onClick={() => c?.resolve(true)}>
            {c?.confirmLabel ?? t('Confirm')}
          </Button>
        </>
      }
    />
  )
}

export function MobileNav() {
  const open = useUI((s) => s.mobileNavOpen)
  const set = useUI((s) => s.setMobileNav)
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <motion.div className="absolute inset-0 bg-ink/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => set(false)} />
          <motion.aside className="absolute top-0 left-0 flex h-full w-[280px] flex-col bg-paper shadow-[var(--shadow-pop)]" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: 'spring', stiffness: 380, damping: 38 }}>
            <div className="flex h-16 items-center justify-between px-5">
              <Logo />
              <button onClick={() => set(false)} className="rounded p-1.5 hover:bg-paper-2" aria-label={t('Close menu')}><X className="size-4" /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
              <SidebarNav collapsed={false} onNavigate={() => set(false)} />
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}

const SHORTCUTS: Array<[string, string]> = [
  ['⌘K / Ctrl K', t('Search & commands')],
  ['N', t('New recipe')],
  ['R', t('Create reel')],
  ['[', t('Collapse / expand sidebar')],
  ['?', t('Show keyboard shortcuts')],
  ...ALL_NAV.filter((n) => n.shortcut).map((n) => [n.shortcut!, t('Go to {page}', { page: n.label })] as [string, string]),
]

export function ShortcutsDialog() {
  const open = useUI((s) => s.shortcutsOpen)
  const set = useUI((s) => s.setShortcuts)
  return (
    <Modal open={open} onClose={() => set(false)} title={t('Keyboard shortcuts')} size="md">
      <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {SHORTCUTS.map(([k, label]) => (
          <li key={k + label} className="flex items-center justify-between gap-3 border-b border-line/60 py-1.5 text-[13px]">
            <span className="text-ink-2">{label}</span>
            <span className="flex gap-1">{k.split(' ').map((p) => <Kbd key={p}>{p}</Kbd>)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 font-meta text-[12px] text-muted">{t('Filming Mode and the Cooking Assistant have their own shortcuts — shown on screen.')}</p>
    </Modal>
  )
}

function isTyping(e: KeyboardEvent) {
  const tt = e.target as HTMLElement
  return tt && (tt.tagName === 'INPUT' || tt.tagName === 'TEXTAREA' || tt.tagName === 'SELECT' || tt.isContentEditable)
}

/** Global keyboard shortcuts + timer ticking. */

export function GlobalEffects() {
  const nav = useNavigate()
  useEffect(() => {
    let gPressed = 0
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        useUI.getState().setPalette(!useUI.getState().paletteOpen)
        return
      }
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (document.querySelector('[role="dialog"]')) return
      if (location.hash.includes('/filming/') || location.hash.includes('/cook/')) return
      const k = e.key
      if (Date.now() - gPressed < 900) {
        gPressed = 0
        const hit = ALL_NAV.find((n) => n.shortcut && n.shortcut.split(' ')[1]?.toLowerCase() === k.toLowerCase())
        if (hit) {
          e.preventDefault()
          nav(hit.to)
        }
        return
      }
      if (k === 'g') gPressed = Date.now()
      else if (k === '?') useUI.getState().setShortcuts(true)
      else if (k === 'n') nav('/recipes/new')
      else if (k === 'r') nav('/reels?new=1')
      else if (k === '[') getSettings('prefs').then((p) => saveSettings('prefs', { sidebarCollapsed: !p.sidebarCollapsed }))
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [nav])

  useEffect(() => {
    const id = setInterval(() => {
      const finished = useTimers.getState().tick()
      for (const f of finished) {
        chime()
        toast.success(t('Timer done: {label}', { label: f.label }))
        try {
          if ('Notification' in window && Notification.permission === 'granted') new Notification(t('Cookflow timer'), { body: f.label })
        } catch {
          /* ignore */
        }
      }
    }, 500)
    return () => clearInterval(id)
  }, [])
  return null
}
