import { Component, type ReactNode } from 'react'
import { RouterProvider } from 'react-router'
import { router } from './router'
import { t } from '@/i18n'

/** Last-resort error boundary: data is never lost because it lives in IndexedDB. */

class RootBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-8">
        <div className="max-w-[480px] text-center">
          <div className="eyebrow mb-3">{t('Something broke')}</div>
          <h1 className="display text-[40px] text-ink">{t('The page could not be displayed.')}</h1>
          <p className="mt-3 text-[14px] text-muted">{t('Your data is safe — it is stored locally in this browser. Reload the page to continue.')}</p>
          <pre className="mt-4 max-h-40 overflow-auto rounded-xl bg-paper-2 p-3 text-left text-[11px] text-ink-2">{String(this.state.error?.message ?? this.state.error)}</pre>
          <button className="mt-5 h-10 rounded-full bg-ink px-5 font-meta text-[13px] font-semibold text-paper" onClick={() => location.reload()}>
            {t('Reload')}</button>
        </div>
      </div>
    )
  }
}

export function App() {
  return (
    <RootBoundary>
      <RouterProvider router={router} />
    </RootBoundary>
  )
}
