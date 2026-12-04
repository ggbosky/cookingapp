import { BarChart3, BookOpen, Calendar, ChefHat, Clapperboard, FlaskConical, Handshake, Image, LayoutDashboard, Lightbulb, Settings, ShoppingBasket, Sparkles, Video } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavItem { to: string; label: string; icon: LucideIcon; shortcut?: string; match?: string[] }
export interface NavGroup { label: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  { label: 'Home', items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, shortcut: 'G H' }] },
  {
    label: 'Create',
    items: [
      { to: '/assistant', label: 'AI Creative Director', icon: Sparkles, shortcut: 'G A' },
      { to: '/studio', label: 'Recipe Studio', icon: ChefHat, shortcut: 'G S' },
      { to: '/reels', label: 'Reel Director', icon: Clapperboard, shortcut: 'G D', match: ['/reels', '/filming'] },
      { to: '/video', label: 'Video Studio', icon: Video, shortcut: 'G V' },
    ],
  },
  {
    label: 'Organize',
    items: [
      { to: '/recipes', label: 'Recipe Library', icon: BookOpen, shortcut: 'G R', match: ['/recipes', '/cook'] },
      { to: '/planner', label: 'Content Planner', icon: Calendar, shortcut: 'G P' },
      { to: '/inspiration', label: 'Inspiration Board', icon: Lightbulb, shortcut: 'G I' },
      { to: '/media', label: 'Media Library', icon: Image, shortcut: 'G M' },
      { to: '/shopping', label: 'Shopping List', icon: ShoppingBasket, shortcut: 'G L' },
    ],
  },
  {
    label: 'Grow',
    items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3, shortcut: 'G N' },
      { to: '/experiments', label: 'Experiments', icon: FlaskConical, shortcut: 'G E' },
      { to: '/collaborations', label: 'Collaborations', icon: Handshake, shortcut: 'G C' },
    ],
  },
  { label: 'System', items: [{ to: '/settings', label: 'Settings', icon: Settings, shortcut: 'G ,' }] },
]

export const ALL_NAV = NAV.flatMap((g) => g.items)
