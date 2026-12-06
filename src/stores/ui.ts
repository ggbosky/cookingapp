import { create } from 'zustand'
import { uid } from '@/lib/utils'
import { t } from '@/i18n'

export type ToastTone = 'success' | 'error' | 'info' | 'warning'
export interface Toast { id: string; title: string; description?: string; tone: ToastTone; action?: { label: string; onClick: () => void } }

export interface ConfirmRequest {
  id: string
  title: string
  description?: string
  confirmLabel?: string
  tone?: 'danger' | 'default'
  resolve: (ok: boolean) => void
}

interface UIState {
  toasts: Toast[]
  confirm?: ConfirmRequest
  paletteOpen: boolean
  mobileNavOpen: boolean
  shortcutsOpen: boolean
  pushToast: (tt: Omit<Toast, 'id'>) => void
  dismissToast: (id: string) => void
  setPalette: (open: boolean) => void
  setMobileNav: (open: boolean) => void
  setShortcuts: (open: boolean) => void
}

export const useUI = create<UIState>((set, get) => ({
  toasts: [],
  paletteOpen: false,
  mobileNavOpen: false,
  shortcutsOpen: false,
  pushToast: (t) => {
    const id = uid('t')
    set({ toasts: [...get().toasts.slice(-3), { ...t, id }] })
    setTimeout(() => get().dismissToast(id), t.tone === 'error' ? 7000 : 4200)
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  setPalette: (paletteOpen) => set({ paletteOpen }),
  setMobileNav: (mobileNavOpen) => set({ mobileNavOpen }),
  setShortcuts: (shortcutsOpen) => set({ shortcutsOpen }),
}))

export const toast = {
  success: (title: string, description?: string, action?: Toast['action']) => useUI.getState().pushToast({ title, description, tone: 'success', action }),
  error: (title: string, description?: string) => useUI.getState().pushToast({ title, description, tone: 'error' }),
  info: (title: string, description?: string, action?: Toast['action']) => useUI.getState().pushToast({ title, description, tone: 'info', action }),
  warning: (title: string, description?: string) => useUI.getState().pushToast({ title, description, tone: 'warning' }),
}

/** Promise-based confirmation dialog for destructive actions. */
export function confirmDialog(opts: Omit<ConfirmRequest, 'id' | 'resolve'>): Promise<boolean> {
  return new Promise((resolve) => {
    useUI.setState({
      confirm: {
        ...opts,
        id: uid('c'),
        resolve: (ok) => {
          useUI.setState({ confirm: undefined })
          resolve(ok)
        },
      },
    })
  })
}

/** Wraps an async action with error → toast handling. */
export async function attempt<T>(fn: () => Promise<T>, errorTitle = t('Something went wrong')): Promise<T | undefined> {
  try {
    return await fn()
  } catch (e) {
    console.error(e)
    toast.error(errorTitle, e instanceof Error ? e.message : String(e))
    return undefined
  }
}
