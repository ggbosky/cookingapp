import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { BookOpen, Clapperboard, CornerDownLeft, FileImage, Lightbulb, Plus, Search, Sparkles, Zap } from 'lucide-react'
import { useTable } from '@/data/store'
import { useUI } from '@/stores/ui'
import { Kbd } from '@/components/ui'
import { cn, matches } from '@/lib/utils'
import { ALL_NAV } from './nav'
import { t } from '@/i18n'

interface Item { id: string; group: string; label: string; sub?: string; icon: ReactNode; run: () => void }

export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen)
  const setOpen = useUI((s) => s.setPalette)
  const nav = useNavigate()
  const recipes = useTable('recipes')
  const reels = useTable('reels')
  const insp = useTable('inspiration')
  const media = useTable('media')
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    if (open) {
      setQ('')
      setIdx(0)
    }
  }, [open])
  const go = (to: string) => () => {
    setOpen(false)
    nav(to)
  }
  const items = useMemo<Item[]>(() => {
    const commands: Item[] = [
      { id: 'c-recipe', group: t('Actions'), label: t('New recipe'), icon: <Plus />, run: go('/recipes/new') },
      { id: 'c-gen', group: t('Actions'), label: t('Generate a recipe draft'), icon: <Sparkles />, run: go('/studio?tab=generate') },
      { id: 'c-reel', group: t('Actions'), label: t('Create a reel'), icon: <Clapperboard />, run: go('/reels?new=1') },
      { id: 'c-ideas', group: t('Actions'), label: t('Generate ideas with the Creative Director'), icon: <Sparkles />, run: go('/assistant') },
      { id: 'c-insp', group: t('Actions'), label: t('Add inspiration'), icon: <Lightbulb />, run: go('/inspiration?new=1') },
      { id: 'c-batch', group: t('Actions'), label: t('Plan a batch filming day'), icon: <Zap />, run: go('/planner?tab=batch') },
      { id: 'c-hooks', group: t('Actions'), label: t('Open Hook Laboratory'), icon: <Zap />, run: go('/reels/hooks') },
      { id: 'c-cover', group: t('Actions'), label: t('Caption & Cover Studio'), icon: <FileImage />, run: go('/reels/publish') },
    ]
    const pages: Item[] = ALL_NAV.map((n) => ({ id: 'n-' + n.to, group: t('Go to'), label: n.label, sub: n.shortcut, icon: <n.icon />, run: go(n.to) }))
    if (!q.trim()) return [...commands, ...pages]
    const r: Item[] = recipes.filter((x) => matches(q, x.title, x.tags, x.ingredients.map((i) => i.name), x.categories)).slice(0, 6).map((x) => ({ id: 'r-' + x.id, group: t('Recipes'), label: x.title, sub: x.categories.join(' · '), icon: <BookOpen />, run: go(`/recipes/${x.id}`) }))
    const p: Item[] = reels.filter((x) => matches(q, x.title, x.notes, x.status)).slice(0, 6).map((x) => ({ id: 'p-' + x.id, group: t('Reel projects'), label: x.title, sub: x.status.replace(/_/g, ' '), icon: <Clapperboard />, run: go(`/reels/${x.id}`) }))
    const i: Item[] = insp.filter((x) => matches(q, x.title, x.note, x.tags, x.source)).slice(0, 5).map((x) => ({ id: 'i-' + x.id, group: t('Inspiration'), label: x.title, sub: x.source, icon: <Lightbulb />, run: go(`/inspiration?item=${x.id}`) }))
    const m: Item[] = media.filter((x) => matches(q, x.name, x.tags, x.category)).slice(0, 5).map((x) => ({ id: 'm-' + x.id, group: t('Media'), label: x.name, sub: x.category, icon: <FileImage />, run: go(`/media?asset=${x.id}`) }))
    return [...r, ...p, ...i, ...m, ...commands.filter((c) => matches(q, c.label)), ...pages.filter((c) => matches(q, c.label))]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, recipes, reels, insp, media])

  useEffect(() => setIdx(0), [q])
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${idx}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [idx])

  const groups: Array<[string, Array<Item & { i: number }>]> = []
  items.forEach((it, i) => {
    const g = groups.find((x) => x[0] === it.group)
    if (g) g[1].push({ ...it, i })
    else groups.push([it.group, [{ ...it, i }]])
  })

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label={t('Search')}>
          <motion.div className="absolute inset-0 bg-ink/25 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.div className="relative w-full max-w-[620px] overflow-hidden rounded-[18px] border border-line bg-paper shadow-[var(--shadow-pop)]" initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.16 }}>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-[18px] text-muted" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setIdx((i) => Math.min(items.length - 1, i + 1))
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setIdx((i) => Math.max(0, i - 1))
                  } else if (e.key === 'Enter') {
                    e.preventDefault()
                    items[idx]?.run()
                  } else if (e.key === 'Escape') setOpen(false)
                }}
                placeholder={t('Search recipes, projects, inspiration, media — or type a command')}
                className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
              />
              <Kbd>Esc</Kbd>
            </div>
            <ul ref={listRef} className="max-h-[56vh] overflow-y-auto p-2">
              {items.length === 0 && <li className="px-3 py-10 text-center text-[13px] text-muted">{t('No results for “{q}”.', { q })}</li>}
              {groups.map(([g, list]) => (
                <li key={g}>
                  <div className="eyebrow px-3 pt-2.5 pb-1.5">{g}</div>
                  <ul>
                    {list.map((it) => (
                      <li key={it.id}>
                        <button data-idx={it.i} onMouseMove={() => setIdx(it.i)} onClick={it.run} className={cn('flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left', idx === it.i ? 'bg-white shadow-[var(--shadow-soft)]' : '')}>
                          <span className="flex size-7 items-center justify-center rounded-[8px] bg-paper-2 text-muted [&>svg]:size-[15px]">{it.icon}</span>
                          <span className="min-w-0 flex-1 truncate text-[13.5px]">{it.label}</span>
                          {it.sub && <span className="truncate font-meta text-[11.5px] text-faint">{it.sub}</span>}
                          {idx === it.i && <CornerDownLeft className="size-3.5 text-faint" />}
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
