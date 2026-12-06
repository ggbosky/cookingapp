/**
 * Local Creative Director — intent-based, uses ONLY the user's own data plus a
 * clearly-labelled demo idea bank. It never claims to be an AI.
 */

import type { ChatAction, IdeaCard, Recipe } from '@/data/schema'
import { addDays, format, nextMonday, parseISO } from 'date-fns'
import { breakdown } from '@/lib/analytics'
import { scaleRecipe } from '@/lib/recipe'
import { formatIngredientAmount } from '@/lib/units'
import { formatNumber, labelize, normalize, uid } from '@/lib/utils'
import { fmtDate } from '@/lib/dates'
import type { AIContext, ChatInput, ChatReply } from '../types'
import { searchIdeas, templateIdeas, type BankIdea } from './ideas'
import { buildConcept } from './reels'
import { dishKind, SIGNATURE_MOMENT } from './recipeKind'
import { t, tn } from '@/i18n'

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
    actions.push({ id: uid('act'), label: t('Open {title}', { title: r0.title }), kind: 'open-recipe', payload: { recipeId: r0.id, servings: s } })
    return {
      content: t('**{title}** scaled from {from} to {to} servings (factor {factor}):', { title: r0.title, from: r0.servings, to: s, factor: (s / r0.servings).toFixed(2) }) + '\n\n' + lines.join('\n') + '\n\n' + t('Baking times may change with a bigger or smaller tin — check doneness earlier or later than the original {cookMin} min.', { cookMin: r0.cookMin }),
      actions,
    }
  }
  if (scale && !r0) {
    return { content: t('Which recipe should I scale? Attach it with the **recipe** button or mention its name, e.g. “Scale Pistachio Tiramisu for 4 people”.') }
  }

  // ── Unfilmed recipes ─────────────────────────
  if (/nenatoc|not (yet )?film|haven.?t film|unfilmed|nenatočil/.test(n)) {
    const list = unfilmed(ctx)
    if (!list.length) return { content: t('Every recipe in your library already has a reel in production or is marked as filmed. Add new recipes or ideas to keep the pipeline full.') }
    list.slice(0, 5).forEach((r) => actions.push({ id: uid('act'), label: t('Create reel: {title}', { title: r.title }), kind: 'create-reel', payload: { recipeId: r.id } }))
    return {
      content: tn(list.length, 'You have **{n}** recipe without a reel in production:', 'You have **{n}** recipes without a reel in production:') + '\n\n' + list.map((r) => `- **${r.title}** — ${labelize(r.status)}${r.isDemo ? ' (' + t('demo') + ')' : ''}`).join('\n') + '\n\n' + t('The ones marked *ready* are the quickest wins.'),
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
      parts.push((target === ctx.today ? t('You already have **{titles}** scheduled for filming today.', { titles: scheduled.map((p) => p.title).join(', ') }) : t('You already have **{titles}** scheduled for filming tomorrow.', { titles: scheduled.map((p) => p.title).join(', ') })))
      scheduled.forEach((p) => actions.push({ id: uid('act'), label: t('Open {title}', { title: p.title }), kind: 'open-reel', payload: { reelId: p.id } }))
    } else if (ready.length) {
      const p = ready[0]
      parts.push((target === ctx.today ? t('Nothing is scheduled today.') : t('Nothing is scheduled tomorrow.')) + ' ' + t('The most urgent project in your pipeline is **{title}** (status: {status}{date}).', { title: p.title, status: labelize(p.status), date: p.publishDate ? ', ' + t('publish date {date}', { date: fmtDate(p.publishDate, 'd MMM') }) : '' }))
      actions.push({ id: uid('act'), label: t('Open {title}', { title: p.title }), kind: 'open-reel', payload: { reelId: p.id } })
      if (ready[1]) parts.push(t('Batch it with **{title}** if you have the time — see Planner → Batch day.', { title: ready[1].title }))
    } else {
      const u = unfilmed(ctx)
      if (u.length) {
        parts.push(t('No reel projects are waiting. From your library, **{title}** hasn’t been filmed yet.', { title: u[0].title }))
        actions.push({ id: uid('act'), label: t('Create reel: {title}', { title: u[0].title }), kind: 'create-reel', payload: { recipeId: u[0].id } })
      }
    }
    const real = ctx.performance.filter((p) => !p.isDemo)
    const cats = breakdown(real, (r) => r.category).filter((c) => c.n >= 2)
    if (cats.length) parts.push(t('Based on your recorded results, **{category}** videos perform best (avg {views} views over {n} videos).', { category: labelize(cats[0].key), views: formatNumber(Math.round(cats[0].avgViews)), n: cats[0].n }))
    else parts.push(t('_I can’t recommend by performance yet — log the results of a few published reels in Analytics first._'))
    return { content: parts.join('\n\n') || t('Your pipeline is empty — add a recipe or an inspiration to get started.'), actions }
  }

  // ── Week plan ─────────────────────────────────
  if (/pristi tyden|příští týden|next week|this week|celý týden|cely tyden|week plan|content plan|obsah na/.test(n)) {
    const monday = nextMonday(parseISO(ctx.today))
    const perWeek = 3
    const pool: Array<{ title: string; recipeId?: string }> = unfilmed(ctx).slice(0, perWeek).map((r) => ({ title: r.title, recipeId: r.id }))
    for (const i of searchIdeas({ limit: 6 })) if (pool.length < perWeek + 1) pool.push({ title: i.title })
    const days = [0, 2, 4, 6].map((d) => format(addDays(monday, d), 'yyyy-MM-dd'))
    const items = pool.slice(0, 4).map((p, i) => ({ ...p, date: days[i] }))
    actions.push({ id: uid('act'), label: t('Add this plan to the Planner'), kind: 'plan-week', payload: { items } })
    return {
      content: t('Here’s a draft for the week of **{monday}** — {count} posts, with filming batched early in the week:', { monday: fmtDate(monday, 'd MMM'), count: items.length }) + '\n\n' + items.map((it) => `- **${fmtDate(it.date, 'EEE d MMM')}** — ${it.title}${it.recipeId ? '' : ' _(' + t('idea from the demo idea bank — needs a recipe') + ')_'}`).join('\n') + '\n\n' + t('**Suggested filming:** batch the first two on {day1}, the rest on {day2}.', { day1: fmtDate(addDays(monday, -1), 'EEEE'), day2: fmtDate(addDays(monday, 2), 'EEEE') }),
      actions,
    }
  }

  // ── Reel for a recipe ─────────────────────────
  if (r0 && /reel|video|natoc|natoč|film|tiktok|short/.test(n) && !/zajimav|zajímav|interesting|better|lepší|lepsi/.test(n)) {
    const c = buildConcept(r0, { platform: 'instagram', targetLengthSec: ctx.profile.preferredVideoLengthSec || 30, videoType: 'tutorial', editStyle: 'fast-cuts', pace: 'medium', hookStyle: 'visual', orientation: '9:16', visualStyle: ctx.profile.visualStyle }, ctx.profile.name)
    actions.push({ id: uid('act'), label: t('Create this Reel project'), kind: 'create-reel', payload: { recipeId: r0.id } })
    return {
      content: `**${c.title}**\n\n${c.idea}\n\n**${t('Hook')}:** ${c.hook}\n\n**${t('Structure')}**\n${c.structure.map((s) => `- ${s}`).join('\n')}\n\n**CTA:** ${c.cta}\n\n${t('Creating the project will also generate a recipe-specific shotlist with a filming order.')}`,
      actions,
    }
  }

  // ── Make video more interesting ───────────────
  if (/zajimav|zajímav|interesting|better|vizual|visual|lepší|lepsi|improve/.test(n)) {
    const kind = r0 ? dishKind(r0) : 'generic'
    const sig = SIGNATURE_MOMENT[kind]
    const tips = [
      t('**Open on the payoff:** {action} ({angle}, {fps} fps). {why}', { action: sig.action.charAt(0).toLowerCase() + sig.action.slice(1), angle: labelize(sig.angle).toLowerCase(), fps: sig.fps, why: sig.why }),
      t('**Change angle every cut** — alternate top-down, 45° and macro so no two consecutive shots look the same.'),
      t('**Add one movement shot** (slow push-in or slide) for every 3–4 static shots.'),
      t('**Use sound**: record clean audio of the key actions (crack, sizzle, pour) — ASMR detail keeps people watching.'),
      t('**Show hands, not faces**: hands entering from the side of the frame feel personal and look tidy.'),
      t('**Loop the ending**: finish on a shot that visually matches the hook so the reel replays seamlessly.'),
      t('**Light:** {setup}; switch off the ceiling light.', { setup: ctx.profile.visualStyle === 'dark-moody' ? t('one side light and a black card opposite for depth') : t('soft side window light with a white bounce card') }),
    ]
    if (r0) actions.push({ id: uid('act'), label: t('Food styling for {title}', { title: r0.title }), kind: 'navigate', payload: { to: `/reels/styling?recipe=${r0.id}` } })
    return { content: `${r0 ? t('For **{title}**:', { title: r0.title }) : t('General ways to make a food reel more visual:')}\n\n${tips.map((tt) => `- ${tt}`).join('\n')}`, actions }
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
    if (noClassicCookies) lines.push(t('Skipping classic cookies — here are holiday concepts with a different shape:'))
    else if (season) lines.push(t('Some {season} concepts that film well:', { season: t(season) }))
    else lines.push(t('A few concepts to start from:'))
    if (own.length) {
      lines.push('\n' + t('From **your library** with {ingredient}: {titles}.', { ingredient: t(ingAlias ?? ""), titles: own.map((r) => `**${r.title}**`).join(', ') }))
      own.slice(0, 2).forEach((r) => actions.push({ id: uid('act'), label: t('Create reel: {title}', { title: r.title }), kind: 'create-reel', payload: { recipeId: r.id } }))
    }
    lines.push(templated
      ? '\n_' + (ideas.length - templated ? tn(ideas.length - templated, '{n} concept from Cookflow’s built-in idea bank, plus', '{n} concepts from Cookflow’s built-in idea bank, plus') + ' ' : '') + tn(templated, '{n} template combination ({ingredient} × proven short-video formats).', '{n} template combinations ({ingredient} × proven short-video formats).', { ingredient: t(ingAlias ?? '') }) + ' ' + t('Local mode, not AI-generated — turn a card into a recipe draft and test it before filming.') + '_'
      : '\n_' + t('Concepts below come from Cookflow’s built-in demo idea bank (local mode, not AI-generated). Turn any card into a recipe draft and test it before filming.') + '_')
    if (countM && ideas.length < limit) lines.push('\n' + t('Only {n} matched in local mode. Connect an AI provider in Settings → AI for more variety.', { n: ideas.length }))
    return { content: lines.join('\n'), ideas: ideas.map(idea), actions }
  }

  // ── Help / fallback ───────────────────────────
  return {
    content: (name ? t('Hi {name}.', { name }) + ' ' : '') + t('I’m running in **local mode** — a rule-based assistant that works offline with your own data. I can:\n\n- suggest what to film next from your pipeline\n- list recipes you haven’t filmed yet\n- scale a recipe (“Scale Cinnamon Rolls for 12 people”)\n- outline a Reel for an attached recipe\n- give visual tips for a video\n- draft a content plan for next week\n- show seasonal or ingredient-based concepts from the demo idea bank\n\nFor open-ended creative conversations, connect an AI provider in **Settings → AI** (your own API key, stored only in this browser).'),
  }
}
