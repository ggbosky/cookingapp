import { BarChart3, BookOpen, Calendar, ChefHat, Clapperboard, FlaskConical, Handshake, Image, LayoutDashboard, Lightbulb, Refrigerator, Settings, ShoppingBasket, Sparkles, Video } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { t } from '@/i18n'

export interface NavItem { to: string; label: string; icon: LucideIcon; shortcut?: string; match?: string[] }
export interface NavGroup { label: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  { label: t('Home'), items: [{ to: '/', label: t('Dashboard'), icon: LayoutDashboard, shortcut: 'G H' }] },
  {
    label: t('Create'),
    items: [
      { to: '/assistant', label: t('AI Creative Director'), icon: Sparkles, shortcut: 'G A' },
      { to: '/studio', label: t('Recipe Studio'), icon: ChefHat, shortcut: 'G S' },
      { to: '/pantry', label: t('What’s at home'), icon: Refrigerator, shortcut: 'G K' },
      { to: '/reels', label: t('Reel Director'), icon: Clapperboard, shortcut: 'G D', match: ['/reels', '/filming'] },
      { to: '/video', label: t('Video Studio'), icon: Video, shortcut: 'G V' },
    ],
  },
  {
    label: t('Organize'),
    items: [
      { to: '/recipes', label: t('Recipe Library'), icon: BookOpen, shortcut: 'G R', match: ['/recipes', '/cook'] },
      { to: '/planner', label: t('Content Planner'), icon: Calendar, shortcut: 'G P' },
      { to: '/inspiration', label: t('Inspiration Board'), icon: Lightbulb, shortcut: 'G I' },
      { to: '/media', label: t('Media Library'), icon: Image, shortcut: 'G M' },
      { to: '/shopping', label: t('Shopping List'), icon: ShoppingBasket, shortcut: 'G L' },
    ],
  },
  {
    label: t('Grow'),
    items: [
      { to: '/analytics', label: t('Analytics'), icon: BarChart3, shortcut: 'G N' },
      { to: '/experiments', label: t('Experiments'), icon: FlaskConical, shortcut: 'G E' },
      { to: '/collaborations', label: t('Collaborations'), icon: Handshake, shortcut: 'G C' },
    ],
  },
  { label: t('System'), items: [{ to: '/settings', label: t('Settings'), icon: Settings, shortcut: 'G ,' }] },
]

export const ALL_NAV = NAV.flatMap((g) => g.items)
