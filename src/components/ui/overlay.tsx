import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { IconButton } from './primitives'
import { t } from '@/i18n'

function useLockScroll(open: boolean) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])
}

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
}

export function Modal({ open, onClose, title, description, children, footer, size = 'md', className, eyebrow }: { open: boolean; onClose: () => void; title?: ReactNode; description?: ReactNode; children?: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string; eyebrow?: ReactNode }) {
  useLockScroll(open)
  useEscape(open, onClose)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) setTimeout(() => ref.current?.querySelector<HTMLElement>('[autofocus],input,textarea,select')?.focus(), 60)
  }, [open])
  const w = { sm: 'max-w-[420px]', md: 'max-w-[560px]', lg: 'max-w-[760px]', xl: 'max-w-[1040px]' }[size]
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true">
          <motion.div className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={ref}
            className={cn('relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[20px] bg-paper shadow-[var(--shadow-pop)] sm:rounded-[18px]', w, className)}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          >
            {(title || description) && (
              <div className="flex items-start justify-between gap-4 border-b border-line px-6 pt-5 pb-4">
                <div className="min-w-0">
                  {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
                  {title && <h2 className="display text-[26px] text-ink">{title}</h2>}
                  {description && <p className="mt-1 text-[13px] text-muted">{description}</p>}
                </div>
                <IconButton label={t('Close')} size="sm" onClick={onClose}>
                  <X className="size-4" />
                </IconButton>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-white/60 px-6 py-3.5">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function Drawer({ open, onClose, title, children, footer, width = 460, eyebrow }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; width?: number; eyebrow?: ReactNode }) {
  useLockScroll(open)
  useEscape(open, onClose)
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75]" role="dialog" aria-modal="true">
          <motion.div className="absolute inset-0 bg-ink/20" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            className="absolute top-0 right-0 flex h-full max-w-full flex-col bg-paper shadow-[var(--shadow-pop)]"
            style={{ width }}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 38 }}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line px-6 pt-5 pb-4">
              <div className="min-w-0">
                {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
                {title && <h2 className="display text-[24px]">{title}</h2>}
              </div>
              <IconButton label={t('Close')} size="sm" onClick={onClose}>
                <X className="size-4" />
              </IconButton>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex items-center justify-end gap-2 border-t border-line px-6 py-3.5">{footer}</div>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export interface MenuItem {
  label: string
  icon?: ReactNode
  onClick: () => void
  danger?: boolean
  disabled?: boolean
  hint?: string
}

export function Menu({ trigger, items, align = 'right', className }: { trigger: (props: { onClick: () => void; 'aria-expanded': boolean }) => ReactNode; items: Array<MenuItem | 'divider'>; align?: 'left' | 'right'; className?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', h)
    document.addEventListener('keydown', k)
    return () => {
      document.removeEventListener('mousedown', h)
      document.removeEventListener('keydown', k)
    }
  }, [open])
  return (
    <div ref={ref} className={cn('relative inline-flex', className)}>
      {trigger({ onClick: () => setOpen((o) => !o), 'aria-expanded': open })}
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            className={cn('absolute top-full z-[60] mt-1.5 min-w-[200px] overflow-hidden rounded-[12px] border border-line bg-white p-1 shadow-[var(--shadow-lift)]', align === 'right' ? 'right-0' : 'left-0')}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.12 }}
          >
            {items.map((it, i) =>
              it === 'divider' ? (
                <div key={i} className="my-1 h-px bg-line" />
              ) : (
                <button
                  key={i}
                  role="menuitem"
                  type="button"
                  disabled={it.disabled}
                  onClick={() => {
                    setOpen(false)
                    it.onClick()
                  }}
                  className={cn('flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[13px] transition-colors disabled:opacity-40', it.danger ? 'text-rose hover:bg-rose-light' : 'text-ink hover:bg-paper-2')}
                >
                  {it.icon && <span className="flex size-4 items-center justify-center text-muted [&>svg]:size-4">{it.icon}</span>}
                  <span className="flex-1">{it.label}</span>
                  {it.hint && <span className="font-meta text-[11px] text-faint">{it.hint}</span>}
                </button>
              ),
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function Popover({ trigger, children, align = 'right', width = 320 }: { trigger: (props: { onClick: () => void; 'aria-expanded': boolean }) => ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right'; width?: number }) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null)
  useEffect(() => {
    if (!open) return
    // Fixed position from the trigger, clamped so the panel always stays inside the viewport.
    const place = () => {
      const r = anchor.current?.getBoundingClientRect()
      if (!r) return
      const vw = window.innerWidth
      const vh = window.innerHeight
      const w = Math.min(width, vw - 16)
      const preferred = align === 'right' ? r.right - w : r.left
      const left = Math.max(8, Math.min(preferred, vw - w - 8))
      const top = Math.min(r.bottom + 8, vh - 120)
      setPos({ top, left, width: w, maxHeight: vh - top - 8 })
    }
    place()
    const h = (e: MouseEvent) => {
      const tt = e.target as Node
      if (!anchor.current?.contains(tt) && !panel.current?.contains(tt)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', h)
    document.addEventListener('keydown', esc)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      document.removeEventListener('mousedown', h)
      document.removeEventListener('keydown', esc)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, align, width])
  return (
    <div ref={anchor} className="relative inline-flex">
      {trigger({ onClick: () => setOpen((o) => !o), 'aria-expanded': open })}
      {createPortal(
        <AnimatePresence>
          {open && pos && (
            <motion.div
              ref={panel}
              className="fixed z-[90] overflow-auto overscroll-contain rounded-[14px] border border-line bg-white shadow-[var(--shadow-lift)]"
              style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxHeight }}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.14 }}
            >
              {children(() => setOpen(false))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  )
}
