import type { NavigateFunction } from 'react-router'
import type { ChatAction, IdeaCard } from '@/data/schema'
import { repo } from '@/data/store'
import { createReelFromRecipe } from '@/services/reels'
import { createRecipeFromDraft } from '@/services/recipes'
import { buildContext, getAI } from '@/ai'
import { toast } from '@/stores/ui'
import { t, tn } from '@/i18n'

/** Executes a chat suggestion. Every action is explicit (user clicks) and local. */

export async function runChatAction(a: ChatAction, nav: NavigateFunction) {
  const p = a.payload as Record<string, any>
  switch (a.kind) {
    case 'open-recipe':
      nav(`/recipes/${p.recipeId}${p.servings ? `?servings=${p.servings}` : ''}`)
      return
    case 'scale-recipe':
      nav(`/recipes/${p.recipeId}?servings=${p.servings ?? 4}`)
      return
    case 'open-reel':
      nav(`/reels/${p.reelId}`)
      return
    case 'navigate':
      nav(String(p.to))
      return
    case 'create-reel': {
      const recipe = await repo.get('recipes', p.recipeId)
      if (!recipe) return toast.error(t('Recipe not found'), t('It may have been deleted.'))
      const res = await createReelFromRecipe(recipe)
      if (res.warning) toast.warning(t('Reel created without a shotlist'), res.warning)
      else toast.success(t('Reel project created'), res.generatedWith ? t('Concept & shotlist by {source}', { source: res.generatedWith }) : undefined)
      nav(`/reels/${res.reel.id}`)
      return
    }
    case 'plan-week': {
      const items = (p.items ?? []) as Array<{ title: string; recipeId?: string; date: string }>
      let n = 0
      for (const it of items) {
        const recipe = it.recipeId ? await repo.get('recipes', it.recipeId) : undefined
        await createReelFromRecipe(recipe, { title: it.title, publishDate: it.date, status: 'planned', generate: !!recipe })
        n++
      }
      toast.success(tn(n, '{n} reel added to the planner', '{n} reels added to the planner'))
      nav('/planner')
      return
    }
    case 'create-recipe-from-idea':
      await ideaToRecipe(p as IdeaCard, nav)
      return
  }
}

export async function ideaToRecipe(idea: IdeaCard, nav: NavigateFunction) {
  const ai = await getAI()
  const ctx = await buildContext()
  const draft = await ai.generateRecipe(
    { theme: idea.title, mainIngredients: idea.keyIngredients, category: idea.category ?? 'desserts', servings: ctx.profile.defaultServings, difficulty: 'easy', style: ctx.profile.visualStyle, restrictions: ctx.profile.avoidIngredients },
    ctx,
  )
  const recipe = await createRecipeFromDraft({ ...draft, title: draft.title || idea.title }, { type: ai.isAI ? 'ai' : 'local-engine' }, true)
  toast.success(t('Draft recipe created'), t('Check quantities and steps before filming — it is marked “Needs verification”.'))
  nav(`/recipes/${recipe.id}`)
}
