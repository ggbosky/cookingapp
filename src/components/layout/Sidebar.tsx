import { NavLink, useLocation } from 'react-router'
import { motion } from 'motion/react'
import { Download, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react'
import { saveSettings, useSettings } from '@/data/store'
import { useAssetUrl } from '@/components/shared/media'
import { Avatar, Kbd } from '@/components/ui'
import { useUI } from '@/stores/ui'
import { cn } from '@/lib/utils'
import { useDesktopBuild } from '@/lib/desktop'
import { NAV } from './nav'
import { NotificationsButton } from './Topbar'
import { t } from '@/i18n'

export function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2.5', collapsed && 'justify-center')}>
      <svg viewBox="0 0 64 64" className="size-8 shrink-0" aria-hidden>
        <rect width="64" height="64" rx="14" fill="#282720" />
        <path d="M20 38c0-9 5.5-16 12-16s12 7 12 16" fill="none" stroke="#E5E9DF" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M16 40h32" stroke="#78836A" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="32" cy="18" r="2.5" fill="#E5E9DF" />
      </svg>
      {!collapsed && (
        <div className="leading-none">
          <div className="font-meta text-[13px] font-extrabold tracking-[0.22em] text-ink">COOKFLOW</div>
          <div className="mt-1 font-meta text-[9.5px] font-semibold uppercase tracking-[0.42em] text-muted">studio</div>
        </div>
      )}
    </div>
  )
}

export function SidebarNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const loc = useLocation()
  return (
    <nav className="flex flex-col gap-5" aria-label={t('Main navigation')}>
      {NAV.map((g) => (
        <div key={g.label}>
          {!collapsed && <div className="eyebrow mb-1.5 px-3 !text-[10px] !text-faint">{g.label}</div>}
          <ul className="flex flex-col gap-0.5">
            {g.items.map((it) => {
              const active = it.to === '/' ? loc.pathname === '/' : (it.match ?? [it.to]).some((m) => loc.pathname === m || loc.pathname.startsWith(m + '/'))
              const Icon = it.icon
              return (
                <li key={it.to}>
                  <NavLink
                    to={it.to}
                    onClick={onNavigate}
                    title={collapsed ? it.label : undefined}
                    className={cn('group relative flex h-9 items-center gap-3 rounded-[10px] px-3 text-[13.5px] transition-colors duration-150', collapsed && 'justify-center px-0', active ? 'text-ink' : 'text-ink-2/80 hover:bg-paper-2/70 hover:text-ink')}
                  >
                    {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-[10px] border border-line bg-white shadow-[var(--shadow-soft)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                    <Icon className={cn('relative size-[17px] shrink-0 transition-colors', active ? 'text-sage-dark' : 'text-muted group-hover:text-ink-2')} strokeWidth={1.8} />
                    {!collapsed && <span className={cn('relative truncate', active && 'font-semibold')}>{it.label}</span>}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function Sidebar() {
  const prefs = useSettings('prefs')
  const profile = useSettings('profile')
  const avatar = useAssetUrl(profile.avatarAssetId)
  const collapsed = prefs.sidebarCollapsed
  const setPalette = useUI((s) => s.setPalette)
  return (
    <aside className={cn('no-print sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-paper/80 backdrop-blur-sm transition-[width] duration-300 ease-[var(--ease-out-soft)] lg:flex', collapsed ? 'w-[72px]' : 'w-[250px]')}>
      <div className={cn('flex h-[68px] items-center', collapsed ? 'justify-center px-2' : 'justify-between px-5')}>
        <Logo collapsed={collapsed} />
        {!collapsed && (
          <div className="flex items-center">
          <NotificationsButton />
          <button onClick={() => saveSettings('prefs', { sidebarCollapsed: true })} className="rounded-md p-1.5 text-faint transition-colors hover:bg-paper-2 hover:text-ink" aria-label={t('Collapse sidebar')} title={t('Collapse sidebar ([)')}>
            <PanelLeftClose className="size-4" />
          </button>
          </div>
        )}
      </div>
      <div className={cn('px-3 pb-3', collapsed && 'px-2')}>
        <button onClick={() => setPalette(true)} className={cn('flex h-9 w-full items-center gap-2 rounded-[10px] border border-line bg-white/70 px-3 text-left text-[13px] text-muted transition-colors hover:border-line-strong', collapsed && 'justify-center px-0')} aria-label={t('Search')}>
          <Search className="size-4 shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1">{t('Search…')}</span>
              <Kbd>⌘K</Kbd>
            </>
          )}
        </button>
      </div>
      <div className={cn('scrollbar-none min-h-0 flex-1 overflow-y-auto pb-4', collapsed ? 'px-2' : 'px-3')}>
        <SidebarNav collapsed={collapsed} />
      </div>
      <DesktopDownload collapsed={collapsed} />
      <div className={cn('border-t border-line p-3', collapsed && 'flex flex-col items-center gap-2 px-2')}>
        {collapsed ? (
          <>
            <NotificationsButton />
            <button onClick={() => saveSettings('prefs', { sidebarCollapsed: false })} className="rounded-md p-2 text-faint hover:bg-paper-2 hover:text-ink" aria-label={t('Expand sidebar')} title={t('Expand sidebar ([)')}>
              <PanelLeftOpen className="size-4" />
            </button>
            <Avatar name={profile.name || t('Creator')} src={avatar} size={30} />
          </>
        ) : (
          <NavLink to="/settings" className="flex items-center gap-2.5 rounded-[10px] p-1.5 transition-colors hover:bg-paper-2">
            <Avatar name={profile.name || t('Creator')} src={avatar} size={32} />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[13px] font-semibold">{profile.name || t('Your studio')}</div>
              <div className="truncate font-meta text-[11.5px] text-muted">{profile.instagram ? '@' + profile.instagram.replace(/^@/, '') : t('Set up your profile')}</div>
            </div>
          </NavLink>
        )}
      </div>
    </aside>
  )
}

/** “Download for Windows” — only when a desktop build is actually published next to the site. */
function DesktopDownload({ collapsed }: { collapsed?: boolean }) {
  const build = useDesktopBuild()
  if (!build) return null
  return (
    <div className={cn('pb-2', collapsed ? 'flex justify-center px-2' : 'px-3')}>
      <NavLink
        to="/settings?tab=about"
        title={t('Download for Windows')}
        className={cn('flex items-center gap-2.5 rounded-[10px] text-[13px] text-ink-2 transition-colors hover:bg-paper-2 hover:text-ink', collapsed ? 'p-2' : 'px-2.5 py-2')}
      >
        <Download className="size-4 shrink-0" />
        {!collapsed && <span className="truncate">{t('Download for Windows')}</span>}
      </NavLink>
    </div>
  )
}
