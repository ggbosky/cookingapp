import { Clock, Heart } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui'
import { DemoBadge } from '@/components/shared/badges'
import { RecipeCover } from '@/components/shared/pickers'
import type { Recipe, RecipeStatus } from '@/data/schema'
import { totalMinutes } from '@/lib/recipe'
import { labelize, minutes, cn } from '@/lib/utils'
import { repo } from '@/data/store'
import { t, tn } from '@/i18n'

export const RECIPE_STATUS_TONE: Record<RecipeStatus, 'neutral' | 'sage' | 'clay' | 'honey' | 'sky' | 'ink' | 'outline'> = {
  idea: 'outline',
  draft: 'neutral',
  testing: 'honey',
  ready: 'sage',
  filmed: 'ink',
  archived: 'outline',
}

export function RecipeCard({ r, reelCount }: { r: Recipe; reelCount?: number }) {
  return (
    <div className="group relative">
      <Link to={`/recipes/${r.id}`} className="block">
        <div className="relative overflow-hidden rounded-[16px]">
          <RecipeCover recipe={r} rounded={false} className="aspect-[4/5] transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.04]" />
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/45 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
          <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
            <Badge tone={RECIPE_STATUS_TONE[r.status]} className="bg-white/90 backdrop-blur">{labelize(r.status)}</Badge>
            {r.isDemo && <DemoBadge />}
            {r.needsVerification && <Badge tone="honey">{t('Verify')}</Badge>}
          </div>
        </div>
        <div className="mt-3 px-0.5">
          <div className="eyebrow mb-1 truncate">{r.categories.map(labelize).join(' · ') || t('Uncategorised')}</div>
          <h3 className="font-display text-[22px] leading-[1.1] text-ink">{r.title}</h3>
          <div className="mt-1.5 flex items-center gap-3 font-meta text-[11.5px] text-muted">
            <span className="inline-flex items-center gap-1"><Clock className="size-3" />{minutes(totalMinutes(r))}</span>
            <span>{t('{servings} servings', { servings: r.servings })}</span>
            <span>{labelize(r.difficulty)}</span>
            {reelCount ? <span>{tn(reelCount, '{n} reel', '{n} reels')}</span> : null}
          </div>
        </div>
      </Link>
      <button
        onClick={() => repo.update('recipes', r.id, { favorite: !r.favorite })}
        className={cn('absolute top-2.5 right-2.5 flex size-8 items-center justify-center rounded-full bg-white/90 backdrop-blur transition-all', r.favorite ? 'text-clay' : 'text-muted opacity-0 group-hover:opacity-100 focus:opacity-100')}
        aria-label={r.favorite ? t('Remove from favourites') : t('Add to favourites')}
      >
        <Heart className={cn('size-4', r.favorite && 'fill-current')} />
      </button>
    </div>
  )
}
