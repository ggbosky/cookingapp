import { Link } from 'react-router'
import { Bell, CheckCheck, Menu as MenuIcon, Search } from 'lucide-react'
import { useNotifications } from '@/data/notifications'
import { getSettings, saveSettings, useSettings } from '@/data/store'
import { Avatar, Popover } from '@/components/ui'
import { useAssetUrl } from '@/components/shared/media'
import { useUI } from '@/stores/ui'
import { cn } from '@/lib/utils'
import { Logo } from './Sidebar'
import { t } from '@/i18n'

export function NotificationsButton() {
  const list = useNotifications()
  const dismissAll = async () => {
    const p = await getSettings('prefs')
    await saveSettings('prefs', { dismissedNotifications: [...p.dismissedNotifications, ...list.map((n) => n.id)].slice(-300) })
  }
  return (
    <Popover
      width={360}
      trigger={(p) => (
        <button {...p} className="relative flex size-9 items-center justify-center rounded-[10px] text-ink-2 transition-colors hover:bg-paper-2" aria-label={t('Notifications ({n})', { n: list.length })}>
          <Bell className="size-[18px]" strokeWidth={1.8} />
          {list.length > 0 && <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-clay font-meta text-[9.5px] font-bold text-white">{list.length > 9 ? '9+' : list.length}</span>}
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="font-meta text-[13px] font-bold">{t('Notifications')}</div>
            {list.length > 0 && (
              <button onClick={dismissAll} className="inline-flex items-center gap-1 font-meta text-[11.5px] font-semibold text-muted hover:text-ink">
                <CheckCheck className="size-3.5" />{' '}{t('Clear all')}</button>
            )}
          </div>
          {list.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-muted">{t('You’re all caught up.')}</div>
          ) : (
            <ul className="max-h-[420px] overflow-y-auto py-1">
              {list.map((n) => (
                <li key={n.id}>
                  <Link to={n.to} onClick={close} className="flex gap-3 px-4 py-2.5 transition-colors hover:bg-paper">
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.tone === 'urgent' ? 'bg-clay' : n.tone === 'warning' ? 'bg-honey' : 'bg-sage')} />
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold">{n.title}</div>
                      <div className="font-meta text-[11.5px] text-muted">{n.detail}</div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Popover>
  )
}

/** Mobile/tablet top bar (desktop uses the sidebar + in-page headers). */

export function MobileTopbar() {
  const setMobileNav = useUI((s) => s.setMobileNav)
  const setPalette = useUI((s) => s.setPalette)
  const profile = useSettings('profile')
  const avatar = useAssetUrl(profile.avatarAssetId)
  return (
    <div className="no-print sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-paper/90 px-3 backdrop-blur lg:hidden">
      <div className="flex items-center gap-1">
        <button onClick={() => setMobileNav(true)} className="flex size-9 items-center justify-center rounded-[10px] hover:bg-paper-2" aria-label={t('Open menu')}>
          <MenuIcon className="size-5" />
        </button>
        <Logo />
      </div>
      <div className="flex items-center gap-1">
        <button onClick={() => setPalette(true)} className="flex size-9 items-center justify-center rounded-[10px] hover:bg-paper-2" aria-label={t('Search')}>
          <Search className="size-[18px]" />
        </button>
        <NotificationsButton />
        <Link to="/settings" aria-label={t('Profile')}>
          <Avatar name={profile.name || t('Creator')} src={avatar} size={30} />
        </Link>
      </div>
    </div>
  )
}
