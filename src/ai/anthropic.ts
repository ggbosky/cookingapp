/**
 * Optional Claude provider. Uses the user's own API key, stored only in this
 * browser's IndexedDB. Nothing is sent unless the user selected this provider
 * and accepted the data notice in Settings → AI.
 */
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import type { HookType } from '@/data/schema'
import { categorizeIngredient, extractMinutes, extractTempC } from '@/lib/food'
import { nowIso, uid } from '@/lib/utils'
import { localProvider } from './local/provider'
import type { AIContext, AIProvider, ChatInput, ChatReply } from './types'
import { lang, t } from '@/i18n'

export const ANTHROPIC_MODELS = [
  { id: 'claude-opus-5-5', label: t('Claude Opus 5.5 (recommended)') },
  { id: 'claude-sonnet-5-5', label: t('Claude Sonnet 5.5 (faster)') },
  { id: 'claude-haiku-5-5', label: t('Claude Haiku 5.5 (fastest, lowest cost)') },
]

function contextSummary(ctx: AIContext) {
  const p = ctx.profile
  const recipes = ctx.recipes.slice(0, 40).map((r) => `- ${r.title} [${r.categories.join('/')}; status ${r.status}]`).join('\n')
  const reels = ctx.reels.slice(0, 30).map((r) => `- ${r.title} [${r.status}${r.publishDate ? `, publish ${r.publishDate}` : ''}]`).join('\n')
  const perf = ctx.performance.filter((x) => !x.isDemo).slice(0, 30).map((x) => `- ${x.title}: ${x.views} views, ${x.saves} saves, ${x.shares} shares, ${x.videoLengthSec}s, hook ${x.hookType ?? '?'}, category ${x.category ?? '?'}`).join('\n')
  const kit = ctx.kitchen.map((k) => `${k.name} (${k.type}${k.color ? ', ' + k.color : ''})`).join(', ')
  return `Creator profile:
Name: ${p.name || 'not set'}; Instagram: ${p.instagram || 'not set'}
Content categories: ${p.contentCategories.join(', ')}; preferred recipe types: ${p.preferredRecipeTypes.join(', ')}
Visual style: ${p.visualStyle}; preferred video length: ${p.preferredVideoLengthSec}s; content language: ${p.contentLanguage}
Favourite ingredients: ${p.favoriteIngredients.join(', ') || '—'}; avoids: ${p.avoidIngredients.join(', ') || '—'}
Equipment: ${p.equipment.join(', ') || '—'}; kitchen props: ${kit || '—'}
Brand caption tone: ${ctx.brand.captionTone}
Today: ${ctx.today}

Recipes in library:
${recipes || '(none)'}

Reel projects:
${reels || '(none)'}

Recorded performance (real data only):
${perf || '(no results recorded yet — do not invent numbers)'}`
}

const SYSTEM = `You are the AI Creative Director inside Cookflow Studio, a personal studio app for a food content creator who makes Instagram Reels and short cooking videos.
Be concrete, practical and specific to the creator's data. Never invent performance numbers or claim to have watched videos you were not given.
When you propose recipes, give exact quantities in metric units and flag that times, temperatures and food safety must be verified by test-cooking.
${lang === 'cs' ? 'The app interface is in Czech: write every human-readable text value (titles, steps, notes, replies) in natural Czech, but keep JSON keys and enum values exactly as specified in English.' : 'Write all human-readable text in English.'}`

function extractJson(text: string) {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const raw = fence ? fence[1] : text
  const start = raw.search(/[[{]/)
  const end = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']'))
  if (start < 0 || end < 0) throw new Error(t('The model did not return JSON.'))
  return JSON.parse(raw.slice(start, end + 1))
}

export class AnthropicProvider implements AIProvider {
  readonly id = 'anthropic' as const
  readonly label: string
  readonly isAI = true
  readonly sendsDataExternally = true
  private client: Anthropic
  constructor(apiKey: string, private model: string) {
    this.label = `Claude (${model})`
    this.client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 })
  }
  meta() {
    return { provider: `anthropic:${this.model}`, isAI: true, at: nowIso() }
  }

  private async complete(system: string, content: Anthropic.MessageParam['content'], history: Anthropic.MessageParam[] = [], maxTokens = 16000): Promise<string> {
    try {
      const res = await this.client.messages.create({
        model: this.model,
        max_tokens: maxTokens,
        system,
        output_config: { effort: 'medium' },
        messages: [...history, { role: 'user', content }],
      } as Anthropic.MessageCreateParamsNonStreaming)
      if (res.stop_reason === 'refusal') throw new Error(t('The model declined this request.'))
      return res.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim()
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) throw new Error(t('Invalid Anthropic API key — check Settings → AI.'))
      if (e instanceof Anthropic.RateLimitError) throw new Error(t('Rate limited by Anthropic — wait a moment and try again.'))
      if (e instanceof Anthropic.APIConnectionError) throw new Error(t('Could not reach the Anthropic API — are you offline?'))
      if (e instanceof Anthropic.APIError) throw new Error(t('Anthropic API error {status}: {message}', { status: e.status ?? '', message: e.message }))
      throw e
    }
  }

  private async json<T>(ctx: AIContext, instruction: string, schema: z.ZodType<T>): Promise<T> {
    const prompt = `${contextSummary(ctx)}\n\nTASK:\n${instruction}\n\nRespond with JSON only, no prose.`
    let last: unknown
    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await this.complete(SYSTEM, prompt)
      try {
        return schema.parse(extractJson(text))
      } catch (e) {
        last = e
      }
    }
    throw new Error(t('The AI response could not be validated.') + ' ' + (last instanceof Error ? last.message.slice(0, 200) : ''))
  }

  async generateText(prompt: string, ctx: AIContext) {
    return this.complete(SYSTEM + '\n\n' + contextSummary(ctx), prompt)
  }

  async chat(input: ChatInput, ctx: AIContext): Promise<ChatReply> {
    const history: Anthropic.MessageParam[] = input.conversation.messages
      .filter((m) => m.id !== input.message.id && !m.error)
      .slice(-16)
      .map((m) => ({ role: m.role, content: m.content }))
    const content: Anthropic.ContentBlockParam[] = []
    for (const img of input.attachedImages) {
      const b64 = await blobToBase64(img)
      content.push({ type: 'image', source: { type: 'base64', media_type: (img.type || 'image/jpeg') as 'image/jpeg', data: b64 } })
    }
    const recipeText = input.attachedRecipes.map((r) => `Attached recipe "${r.title}" (serves ${r.servings}):\nIngredients: ${r.ingredients.map((i) => `${i.quantity ?? ''} ${i.unit} ${i.name}`.trim()).join('; ')}\nSteps: ${r.steps.map((s, i) => `${i + 1}. ${s.text}`).join(' ')}`).join('\n\n')
    content.push({ type: 'text', text: `${recipeText ? recipeText + '\n\n' : ''}${input.message.content}\n\nReply as JSON: {"content": "markdown answer", "ideas": [{"title","summary","category" (one of breakfast,lunch,dinner,desserts,snacks,drinks,baking,healthy,seasonal),"keyIngredients": string[],"hook"}] (optional, only when proposing concepts)}` })
    const text = await this.complete(`${SYSTEM}\n\n${contextSummary(ctx)}`, content, history)
    try {
      const parsed = z.object({ content: z.string(), ideas: z.array(z.object({ title: z.string(), summary: z.string(), category: z.string().optional(), keyIngredients: z.array(z.string()).default([]), hook: z.string().optional() })).optional() }).parse(extractJson(text))
      return {
        content: parsed.content,
        ideas: parsed.ideas?.map((i) => ({ id: uid('idea'), title: i.title, summary: i.summary, keyIngredients: i.keyIngredients, hook: i.hook, category: (['breakfast', 'lunch', 'dinner', 'desserts', 'snacks', 'drinks', 'baking', 'healthy', 'seasonal'] as const).find((c) => c === i.category) })),
      }
    } catch {
      return { content: text }
    }
  }

  async generateRecipe(brief: Parameters<AIProvider['generateRecipe']>[0], ctx: AIContext) {
    const S = z.object({
      title: z.string(), description: z.string(), servings: z.number(), prepMin: z.number(), cookMin: z.number(), restMin: z.number().optional(),
      difficulty: z.enum(['easy', 'medium', 'hard']),
      ingredients: z.array(z.object({ name: z.string(), quantity: z.number().nullable(), unit: z.string(), note: z.string().optional(), group: z.string().optional() })),
      steps: z.array(z.string()), tips: z.array(z.string()), substitutions: z.array(z.object({ ingredient: z.string(), options: z.array(z.string()) })), tags: z.array(z.string()),
    })
    const d = await this.json(ctx, `Create one recipe. Brief: ${JSON.stringify(brief)}. Units: g, ml, tsp, tbsp, pc, clove, pinch. Keys: title, description, servings, prepMin, cookMin, restMin, difficulty, ingredients[{name,quantity,unit,note,group}], steps[string], tips[string], substitutions[{ingredient, options[]}], tags[string].`, S)
    return {
      title: d.title, description: d.description, categories: [brief.category], servings: d.servings, prepMin: d.prepMin, cookMin: d.cookMin, restMin: d.restMin, difficulty: d.difficulty,
      ingredients: d.ingredients.map((i) => ({ id: uid('ing'), name: i.name, quantity: i.quantity, unit: i.unit, note: i.note, group: i.group, category: categorizeIngredient(i.name) })),
      steps: d.steps.map((tt) => ({ id: uid('stp'), text: tt, durationMin: extractMinutes(tt), tempC: extractTempC(tt) })),
      tips: d.tips, substitutions: d.substitutions, tags: d.tags,
      notes: `Generated by ${this.label}. AI recipes are suggestions — verify quantities, times, temperatures and food safety by test-cooking before filming.`,
    }
  }

  async generateReelConcept(recipe: Parameters<AIProvider['generateReelConcept']>[0], settings: Parameters<AIProvider['generateReelConcept']>[1], ctx: AIContext) {
    const S = z.object({ title: z.string(), idea: z.string(), concept: z.string(), hook: z.string(), openingScene: z.string(), structure: z.array(z.string()), closingScene: z.string(), cta: z.string(), recommendedLengthSec: z.number() })
    const c = await this.json(ctx, `Design a Reel concept for recipe "${recipe.title}" (ingredients: ${recipe.ingredients.map((i) => i.name).join(', ')}; steps: ${recipe.steps.map((s) => s.text).join(' | ')}). Settings: ${JSON.stringify(settings)}. Keys: title, idea, concept, hook, openingScene, structure (array of timed beats), closingScene, cta, recommendedLengthSec.`, S)
    return { ...c, meta: this.meta() }
  }

  async generateShotlist(recipe: Parameters<AIProvider['generateShotlist']>[0], settings: Parameters<AIProvider['generateShotlist']>[1], ctx: AIContext) {
    const S = z.array(z.object({
      title: z.string(), description: z.string(),
      angle: z.enum(['top-down', '45-degree', 'eye-level', 'side', 'close-up', 'macro', 'over-shoulder', 'pov']),
      shotType: z.enum(['wide', 'medium', 'close-up', 'macro', 'insert', 'hands', 'hero', 'b-roll']),
      movement: z.enum(['static', 'slide', 'push-in', 'pull-out', 'pan', 'tilt', 'handheld', 'orbit']),
      durationSec: z.number(), fps: z.number(), lighting: z.string(), instructions: z.string(), note: z.string().default(''),
      phase: z.enum(['hook', 'ingredients', 'prep', 'cooking', 'baking', 'assembly', 'serving', 'final', 'b-roll']),
      setup: z.string(), stepIndex: z.number().optional(),
    }))
    const shots = await this.json(ctx, `Create a shotlist (array, in final video order) for a ${settings.targetLengthSec}s ${settings.orientation} reel of "${recipe.title}". Every shot must be specific to THIS recipe's steps:\n${recipe.steps.map((s, i) => `${i}. ${s.text}`).join('\n')}\nSettings: ${JSON.stringify(settings)}. Each item keys: title, description, angle, shotType, movement, durationSec, fps, lighting, instructions, note, phase, setup (short location label like "counter · top-down"), stepIndex (index of recipe step, optional).`, S)
    return shots.map((s) => ({ ...s, stepRef: s.stepIndex != null ? recipe.steps[s.stepIndex]?.id : undefined }))
  }

  async generateHooks(recipe: Parameters<AIProvider['generateHooks']>[0], types: HookType[], ctx: AIContext) {
    const S = z.array(z.object({ type: z.enum(['visual', 'text', 'curiosity', 'emotional', 'product', 'close-up']), text: z.string(), visual: z.string(), durationSec: z.number(), shotType: z.string(), why: z.string() }))
    return this.json(ctx, `Write hooks (first 1–3 seconds) for a reel of "${recipe.title}". Types: ${types.join(', ')} — two per type. Keys: type, text (on-screen/spoken text, may be empty for pure visual), visual, durationSec, shotType, why.`, S)
  }

  async generateCaption(recipe: Parameters<AIProvider['generateCaption']>[0], opts: Parameters<AIProvider['generateCaption']>[1], ctx: AIContext) {
    const S = z.object({ text: z.string(), short: z.string(), hashtags: z.array(z.string()) })
    const ws = opts.useWritingStyle && ctx.profile.writingStyle ? `Match this writing style (examples):\n${ctx.profile.writingStyle.samples.slice(0, 4).join('\n---\n')}` : ''
    const c = await this.json(ctx, `Write an Instagram caption for "${recipe.title}". Language: ${opts.language === 'cs' ? 'Czech' : 'English'}. Tone: ${opts.tone}. Length: ${opts.length}. Emojis: about ${opts.emojiCount}. ${opts.includeIngredients ? 'Include the ingredient list.' : ''} ${opts.includeMethod ? 'Include short method.' : ''} CTA: ${opts.cta}. ${opts.hashtagCount} hashtags. ${ws}\nIngredients: ${recipe.ingredients.map((i) => `${i.quantity ?? ''} ${i.unit} ${i.name}`).join('; ')}\nKeys: text (full caption incl. hashtags at end), short (one-line), hashtags[].`, S)
    return { ...c, language: opts.language, tone: opts.tone }
  }

  async stylingAdvice(recipe: Parameters<AIProvider['stylingAdvice']>[0], ctx: AIContext) {
    const S = z.object({ summary: z.string(), sections: z.array(z.object({ title: z.string(), items: z.array(z.string()) })), palette: z.array(z.object({ name: z.string(), hex: z.string() })), equipmentUsed: z.array(z.string()), missingEquipment: z.array(z.string()) })
    return this.json(ctx, `Give food styling advice for "${recipe.title}" (ingredients: ${recipe.ingredients.map((i) => i.name).join(', ')}). Only recommend props from the creator's kitchen list when possible; list anything missing in missingEquipment. Sections: Serving vessel, Background & surface, Colour story, Ingredient placement, Light, Camera, Final shot checklist. Keys: summary, sections[{title, items[]}], palette[{name, hex}], equipmentUsed[], missingEquipment[].`, S)
  }

  async analyzeImage(image: Blob, prompt: string) {
    const b64 = await blobToBase64(image)
    const text = await this.complete(SYSTEM, [
      { type: 'image', source: { type: 'base64', media_type: (image.type || 'image/jpeg') as 'image/jpeg', data: b64 } },
      { type: 'text', text: prompt },
    ])
    return { supported: true, text }
  }

  async analyzeVideo() {
    return localProvider.analyzeVideo('')
  }
}

export async function blobToBase64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer())
  let s = ''
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(s)
}
