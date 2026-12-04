/**
 * Local Creative Director — intent-based, uses ONLY the user's own data plus a
 * clearly-labelled demo idea bank. It never claims to be an AI.
 */
import type { ChatAction, IdeaCard, Recipe } from '@/data/schema'
import { addDays, format, nextMonday, parseISO } from 'date-fns'
import { breakdown } from '@/lib/analytics'
import { scaleRecipe } from '@/lib/recipe'
import { formatIngredientAmount } from '@/lib/units'
import { normalize, uid } from '@/lib/utils'
import type { AIContext, ChatInput, ChatReply } from '../types'
import { searchIdeas, templateIdeas, type BankIdea } from './ideas'
import { buildConcept } from './reels'
import { dishKind, SIGNATURE_MOMENT } from './recipeKind'

const ING_ALIASES: Array<[RegExp, string]> = [
  [/pistac|pistác|pistach/, 'pistachio'], [/cokol|chocolate|čokol/, 'chocolate'], [/jahod|strawberr/, 'strawberr'], [/citron|lemon/, 'lemon'],
  [/skoric|skořic|cinnamon/, 'cinnamon'], [/dyn|dýn|pumpkin/, 'pumpkin'], [/jablk|apple/, 'apple'], [/matcha/, 'matcha'], [/syr|sýr|cheese|brie|feta/, 'cheese'],
  [/hrusk|hrušk|pear/, 'pear'], [/brambor|potato/, 'potato'], [/kava|káv|coffee|espresso/, 'espresso'], [/malin|raspberr/, 'raspberr'], [/mascarpone/, 'mascarpone'],
]

function idea(i: BankIdea): IdeaCard {
  return { id: uid('idea'), title: i.title, summary: i.summary, category: i.category, keyIngredients: i.keyIngredients, hook: i.hook }
}

function findRecipesInText(text: string, recipes: Recipe[]) {
  const n = normalize(text)
  return recipes.filter((r) => n.includes(normalize(r.title)) || normalize(r.title).split(' ').filter((w) => w.length > 4).some((w) => n.includes(w)))
}

const unfilmed = (ctx: AIContext) =>
  ctx.recipes.filter((r) => r.status !== 'archived' && r.status !== 'filmed' && !ctx.reels.some((p) => p.recipeId === r.id && ['filming', 'editing', 'review', 'ready_to_publish', 'published'].includes(p.status)))

export function localChat(input: ChatInput, ctx: AIContext): ChatReply {
  const text = input.message.content
  const n = normalize(text)
  const attached = input.attachedRecipes.length ? input.attachedRecipes : findRecipesInText(text, ctx.recipes).slice(0, 1)
  const r0 = attached[0]
  const actions: ChatAction[] = []
  const name = ctx.profile.name ? ctx.profile.name.split(' ')[0] : ''

  // ── Scale recipe ─────────────────────────────
  const scale = n.match(/(\d+)\s*(osob|lidi|people|persons|servings|porc|portions|guests)/)
  if (scale && r0) {
    const s = Number(scale[1])
    const scaled = scaleRecipe(r0, s)
    const lines = scaled.ingredients.map((i) => `- ${[formatIngredientAmount(i.quantity, i.unit, ctx.profile.units), i.name].filter(Boolean).join(' ')}`)
    actions.push({ id: uid('act'), label: `Open ${r0.title}`, kind: 'open-recipe', payload: { recipeId: r0.id, servings: s } })
    return {
      content: `**${r0.title}** scaled from ${r0.servings} to ${s} servings (factor ${(s / r0.servings).toFixed(2)}):\n\n${lines.join('\n')}\n\nBaking times may change with a bigger or smaller tin — check doneness earlier or later than the original ${r0.cookMin} min.`,
      actions,
    }
  }
  if (scale && !r0) {
    return { content: 'Which recipe should I scale? Attach it with the **recipe** button or mention its name, e.g. “Scale Pistachio Tiramisu for 4 people”.' }
  }

  // ── Unfilmed recipes ─────────────────────────
  if (/nenatoc|not (yet )?film|haven.?t film|unfilmed|nenatočil/.test(n)) {
    const list = unfilmed(ctx)
    if (!list.length) return { content: 'Every recipe in your library already has a reel in production or is marked as filmed. Add new recipes or ideas to keep the pipeline full.' }
    list.slice(0, 5).forEach((r) => actions.push({ id: uid('act'), label: `Create reel: ${r.title}`, kind: 'create-reel', payload: { recipeId: r.id } }))
    return {
      content: `You have **${list.length}** recipe${list.length === 1 ? '' : 's'} without a reel in production:\n\n${list.map((r) => `- **${r.title}** — ${r.status}${r.isDemo ? ' (demo)' : ''}`).join('\n')}\n\nThe ones marked *ready* are the quickest wins.`,
      actions,
    }
  }

  // ── What to film tomorrow / today ─────────────
  if (/zitra|zítra|tomorrow|dnes|today|co (mam|mám) natocit|what should i (film|shoot|make)|co natocit/.test(n)) {
    const target = /zitra|zítra|tomorrow/.test(n) ? format(addDays(parseISO(ctx.today), 1), 'yyyy-MM-dd') : ctx.today
    const scheduled = ctx.reels.filter((p) => p.filmingDate === target)
    const ready = ctx.reels.filter((p) => ['ready_to_film', 'shopping', 'planned'].includes(p.status)).sort((a, b) => (a.publishDate ?? a.deadline ?? '9999').localeCompare(b.publishDate ?? b.deadline ?? '9999'))
    const parts: string[] = []
    if (scheduled.length) {
      parts.push(`You already have **${scheduled.map((p) => p.title).join(', ')}** scheduled for filming ${target === ctx.today ? 'today' : 'tomorrow'}.`)
      scheduled.forEach((p) => actions.push({ id: uid('act'), label: `Open ${p.title}`, kind: 'open-reel', payload: { reelId: p.id } }))
    } else if (ready.length) {
      const p = ready[0]
      parts.push(`Nothing is scheduled ${target === ctx.today ? 'today' : 'tomorrow'}. The most urgent project in your pipeline is **${p.title}** (status: ${p.status.replace(/_/g, ' ')}${p.publishDate ? `, publish date ${format(parseISO(p.publishDate), 'd MMM')}` : ''}).`)
      actions.push({ id: uid('act'), label: `Open ${p.title}`, kind: 'open-reel', payload: { reelId: p.id } })
      if (ready[1]) parts.push(`Batch it with **${ready[1].title}** if you have the time — see Planner → Batch day.`)
    } else {
      const u = unfilmed(ctx)
      if (u.length) {
        parts.push(`No reel projects are waiting. From your library, **${u[0].title}** hasn’t been filmed yet.`)
        actions.push({ id: uid('act'), label: `Create reel: ${u[0].title}`, kind: 'create-reel', payload: { recipeId: u[0].id } })
      }
    }
    const real = ctx.performance.filter((p) => !p.isDemo)
    const cats = breakdown(real, (r) => r.category).filter((c) => c.n >= 2)
    if (cats.length) parts.push(`Based on your recorded results, **${cats[0].key}** videos perform best (avg ${Math.round(cats[0].avgViews).toLocaleString()} views over ${cats[0].n} videos).`)
    else parts.push('_I can’t recommend by performance yet — log the results of a few published reels in Analytics first._')
    return { content: parts.join('\n\n') || 'Your pipeline is empty — add a recipe or an inspiration to get started.', actions }
  }

  // ── Week plan ─────────────────────────────────
  if (/pristi tyden|příští týden|next week|this week|celý týden|cely tyden|week plan|content plan|obsah na/.test(n)) {
    const monday = nextMonday(parseISO(ctx.today))
    const perWeek = 3
    const pool: Array<{ title: string; recipeId?: string }> = unfilmed(ctx).slice(0, perWeek).map((r) => ({ title: r.title, recipeId: r.id }))
    for (const i of searchIdeas({ limit: 6 })) if (pool.length < perWeek + 1) pool.push({ title: i.title })
    const days = [0, 2, 4, 6].map((d) => format(addDays(monday, d), 'yyyy-MM-dd'))
    const items = pool.slice(0, 4).map((p, i) => ({ ...p, date: days[i] }))
    actions.push({ id: uid('act'), label: 'Add this plan to the Planner', kind: 'plan-week', payload: { items } })
    return {
      content: `Here’s a draft for the week of **${format(monday, 'd MMM')}** — ${items.length} posts, with filming batched early in the week:\n\n${items.map((it) => `- **${format(parseISO(it.date), 'EEE d MMM')}** — ${it.title}${it.recipeId ? '' : ' _(idea from the demo idea bank — needs a recipe)_'}`).join('\n')}\n\n**Suggested filming:** batch the first two on ${format(addDays(monday, -1), 'EEEE')}, the rest on ${format(addDays(monday, 2), 'EEEE')}.`,
      actions,
    }
  }

  // ── Reel for a recipe ─────────────────────────
  if (r0 && /reel|video|natoc|natoč|film|tiktok|short/.test(n) && !/zajimav|zajímav|interesting|better|lepší|lepsi/.test(n)) {
    const c = buildConcept(r0, { platform: 'instagram', targetLengthSec: ctx.profile.preferredVideoLengthSec || 30, videoType: 'tutorial', editStyle: 'fast-cuts', pace: 'medium', hookStyle: 'visual', orientation: '9:16', visualStyle: ctx.profile.visualStyle }, ctx.profile.name)
    actions.push({ id: uid('act'), label: 'Create this Reel project', kind: 'create-reel', payload: { recipeId: r0.id } })
    return {
      content: `**${c.title}**\n\n${c.idea}\n\n**Hook:** ${c.hook}\n\n**Structure**\n${c.structure.map((s) => `- ${s}`).join('\n')}\n\n**CTA:** ${c.cta}\n\nCreating the project will also generate a recipe-specific shotlist with a filming order.`,
      actions,
    }
  }

  // ── Make video more interesting ───────────────
  if (/zajimav|zajímav|interesting|better|vizual|visual|lepší|lepsi|improve/.test(n)) {
    const kind = r0 ? dishKind(r0) : 'generic'
    const sig = SIGNATURE_MOMENT[kind]
    const tips = [
      `**Open on the payoff:** ${sig.action.toLowerCase()} (${sig.angle.replace('-', ' ')}, ${sig.fps} fps). ${sig.why}`,
      '**Change angle every cut** — alternate top-down, 45° and macro so no two consecutive shots look the same.',
      '**Add one movement shot** (slow push-in or slide) for every 3–4 static shots.',
      '**Use sound**: record clean audio of the key actions (crack, sizzle, pour) — ASMR detail keeps people watching.',
      '**Show hands, not faces**: hands entering from the side of the frame feel personal and look tidy.',
      '**Loop the ending**: finish on a shot that visually matches the hook so the reel replays seamlessly.',
      `**Light:** ${ctx.profile.visualStyle === 'dark-moody' ? 'one side light and a black card opposite for depth' : 'soft side window light with a white bounce card'}; switch off the ceiling light.`,
    ]
    if (r0) actions.push({ id: uid('act'), label: `Food styling for ${r0.title}`, kind: 'navigate', payload: { to: `/reels/styling?recipe=${r0.id}` } })
    return { content: `${r0 ? `For **${r0.title}**:` : 'General ways to make a food reel more visual:'}\n\n${tips.map((t) => `- ${t}`).join('\n')}`, actions }
  }

  // ── Seasonal / themed ideas ──────────────────
  const season = /vanoc|vánoč|christmas|xmas|holiday|advent/.test(n) ? 'christmas' : /leto|léto|summer/.test(n) ? 'summer' : /podzim|autumn|fall/.test(n) ? 'autumn' : /jaro|spring/.test(n) ? 'spring' : /valentin/.test(n) ? 'valentine' : /velikono|easter/.test(n) ? 'easter' : undefined
  const noClassicCookies = /cukrov|cookie|sušen/.test(n) && /(nechci|ne |not|without|bez|no )/.test(n)
  const countM = n.match(/(\d+)\s*(rychl|quick|fast|easy|nápad|napad|idea|dezert|dessert|recept)/)
  const quick = /rychl|quick|fast|easy|5 min|10 min/.test(n)
  const dessert = /dezert|dessert|sladk|sweet/.test(n)
  const ingAlias = ING_ALIASES.find(([re]) => re.test(n))?.[1]
  if (season || quick || dessert || ingAlias || countM || /napad|nápad|idea|vymysli|navrhni|inspir|suggest/.test(n)) {
    const limit = countM ? Math.min(8, Number(countM[1])) : 4
    let ideas = searchIdeas({ tags: season ? [season] : quick ? ['quick'] : undefined, exclude: noClassicCookies ? ['classic-cookie'] : undefined, ingredient: ingAlias, category: dessert ? 'desserts' : undefined, maxMinutes: quick ? 30 : undefined, limit })
    if (!ideas.length && ingAlias) ideas = searchIdeas({ ingredient: ingAlias, limit })
    if (!ideas.length) ideas = searchIdeas({ tags: season ? [season] : undefined, limit })
    const savoryIng = ['cheese', 'potato'].includes(ingAlias ?? '')
    let templated = 0
    if (ingAlias && ideas.length < limit) {
      const extra = templateIdeas(ingAlias, limit - ideas.length, { savory: savoryIng && !dessert, skipTitles: [...ideas.map((i) => i.title), ...ctx.recipes.map((r) => r.title)] })
      templated = extra.length
      ideas = [...ideas, ...extra]
    }
    const own = ingAlias ? ctx.recipes.filter((r) => r.ingredients.some((i) => normalize(i.name).includes(ingAlias)) || normalize(r.title).includes(ingAlias)) : []
    const lines: string[] = []
    if (noClassicCookies) lines.push('Skipping classic cookies — here are holiday concepts with a different shape:')
    else if (season) lines.push(`Some ${season} concepts that film well:`)
    else lines.push('A few concepts to start from:')
    if (own.length) {
      lines.push(`\nFrom **your library** with ${ingAlias}: ${own.map((r) => `**${r.title}**`).join(', ')}.`)
      own.slice(0, 2).forEach((r) => actions.push({ id: uid('act'), label: `Create reel: ${r.title}`, kind: 'create-reel', payload: { recipeId: r.id } }))
    }
    lines.push(templated
      ? `\n_${ideas.length - templated ? `${ideas.length - templated} concept${ideas.length - templated === 1 ? '' : 's'} from Cookflow’s built-in idea bank, plus ` : ''}${templated} template combination${templated === 1 ? '' : 's'} (${ingAlias} × proven short-video formats). Local mode, not AI-generated — turn a card into a recipe draft and test it before filming._`
      : '\n_Concepts below come from Cookflow’s built-in demo idea bank (local mode, not AI-generated). Turn any card into a recipe draft and test it before filming._')
    if (countM && ideas.length < limit) lines.push(`\nOnly ${ideas.length} matched in local mode. Connect an AI provider in Settings → AI for more variety.`)
    return { content: lines.join('\n'), ideas: ideas.map(idea), actions }
  }

  // ── Help / fallback ───────────────────────────
  return {
    content: `${name ? `Hi ${name}. ` : ''}I’m running in **local mode** — a rule-based assistant that works offline with your own data. I can:\n\n- suggest what to film next from your pipeline\n- list recipes you haven’t filmed yet\n- scale a recipe (“Scale Cinnamon Rolls for 12 people”)\n- outline a Reel for an attached recipe\n- give visual tips for a video\n- draft a content plan for next week\n- show seasonal or ingredient-based concepts from the demo idea bank\n\nFor open-ended creative conversations, connect an AI provider in **Settings → AI** (your own API key, stored only in this browser).`,
  }
}
