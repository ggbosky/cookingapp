import { useMemo } from 'react'
import { addDays, format } from 'date-fns'
import { daysUntil, todayISO } from '@/lib/dates'
import { useSettings, useTable } from './store'

export interface AppNotification { id: string; title: string; detail: string; to: string; tone: 'info' | 'warning' | 'urgent'; date?: string }

/** Derived, data-driven notifications (nothing is sent anywhere). */
export function useNotifications() {
  const reels = useTable('reels')
  const events = useTable('events')
  const collabs = useTable('collaborations')
  const inventory = useTable('inventory')
  const prefs = useSettings('prefs')
  return useMemo(() => {
    const out: AppNotification[] = []
    const today = todayISO()
    const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd')
    for (const r of reels) {
      if (r.filmingDate === today && r.status !== 'published') out.push({ id: `film-${r.id}-${today}`, title: `Filming today: ${r.title}`, detail: 'Open Filming Mode when you’re set up.', to: `/reels/${r.id}`, tone: 'urgent', date: today })
      else if (r.filmingDate === tomorrow) out.push({ id: `film-${r.id}-${tomorrow}`, title: `Filming tomorrow: ${r.title}`, detail: 'Check the shopping list and charge batteries.', to: `/reels/${r.id}`, tone: 'info', date: tomorrow })
      if (r.publishDate && r.status !== 'published') {
        const d = daysUntil(r.publishDate)
        if (d < 0) out.push({ id: `late-${r.id}-${r.publishDate}`, title: `Overdue: ${r.title}`, detail: `Planned for ${format(new Date(r.publishDate), 'd MMM')} — reschedule or mark as published.`, to: `/reels/${r.id}`, tone: 'urgent', date: r.publishDate })
        else if (d <= 2) out.push({ id: `pub-${r.id}-${r.publishDate}`, title: `Publishing ${d === 0 ? 'today' : d === 1 ? 'tomorrow' : 'in 2 days'}: ${r.title}`, detail: `Status: ${r.status.replace(/_/g, ' ')}`, to: `/reels/${r.id}`, tone: d === 0 ? 'urgent' : 'warning', date: r.publishDate })
      }
    }
    for (const c of collabs) {
      if (c.deadline && !['delivered', 'paid'].includes(c.status)) {
        const d = daysUntil(c.deadline)
        if (d <= 7) out.push({ id: `col-${c.id}-${c.deadline}`, title: `${c.brand}: deadline ${d < 0 ? 'passed' : d === 0 ? 'today' : `in ${d} days`}`, detail: `${c.videosRequired} video(s) · ${c.status.replace('_', ' ')}`, to: '/collaborations', tone: d <= 2 ? 'urgent' : 'warning', date: c.deadline })
      }
      for (const inv of c.invoices) {
        if (!inv.paid && inv.dueAt && daysUntil(inv.dueAt) < 0) out.push({ id: `inv-${inv.id}`, title: `Invoice ${inv.number} overdue`, detail: c.brand, to: '/collaborations', tone: 'warning', date: inv.dueAt })
      }
    }
    for (const i of inventory) {
      if (i.expiresAt) {
        const d = daysUntil(i.expiresAt)
        if (d <= 2) out.push({ id: `exp-${i.id}-${i.expiresAt}`, title: `${i.name} ${d < 0 ? 'expired' : d === 0 ? 'expires today' : `expires in ${d} day${d === 1 ? '' : 's'}`}`, detail: 'Use it in a recipe or remove it from the pantry.', to: '/shopping?tab=pantry', tone: d < 0 ? 'urgent' : 'warning', date: i.expiresAt })
      }
    }
    for (const e of events) {
      if (e.date === today && !e.done && !e.reelId) out.push({ id: `evt-${e.id}`, title: e.title, detail: `Today${e.time ? ' at ' + e.time : ''}`, to: '/planner', tone: 'info', date: today })
    }
    const dismissed = new Set(prefs.dismissedNotifications)
    const rank = { urgent: 0, warning: 1, info: 2 }
    return out.filter((n) => !dismissed.has(n.id)).sort((a, b) => rank[a.tone] - rank[b.tone])
  }, [reels, events, collabs, inventory, prefs.dismissedNotifications])
}
