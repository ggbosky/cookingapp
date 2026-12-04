import { Outlet, useLocation } from 'react-router'
import { motion } from 'motion/react'
import { Sidebar } from './Sidebar'
import { MobileTopbar } from './Topbar'
import { CommandPalette } from './CommandPalette'
import { ConfirmHost, GlobalEffects, MobileNav, ShortcutsDialog, Toaster } from './Hosts'
import { TimerDock } from '@/features/cooking/TimerDock'
import { useSettings } from '@/data/store'

export function AppShell() {
  const loc = useLocation()
  const prefs = useSettings('prefs')
  return (
    <div className="flex min-h-screen" style={{ ['--sidebar' as string]: prefs.sidebarCollapsed ? '72px' : '250px' }}>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopbar />
        <main className="min-w-0 flex-1">
          <motion.div key={loc.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}>
            <Outlet />
          </motion.div>
        </main>
      </div>
      <TimerDock />
      <GlobalLayer />
    </div>
  )
}

/** Overlays that are also needed by full-screen routes (Filming / Cooking modes). */
export function GlobalLayer() {
  return (
    <>
      <MobileNav />
      <CommandPalette />
      <ShortcutsDialog />
      <ConfirmHost />
      <Toaster />
      <GlobalEffects />
    </>
  )
}
