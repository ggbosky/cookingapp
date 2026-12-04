import { nowIso } from '@/lib/utils'
import type { AIProvider } from '../types'
import { buildCaption } from './captions'
import { localChat } from './chat'
import { buildHooks } from './hooks'
import { draftRecipe } from './recipes'
import { buildConcept, buildShotlist } from './reels'
import { buildStyling } from './styling'

let hookVariant = 0

/** Offline, deterministic, rule-based. Never presented as AI. */
export const localProvider: AIProvider = {
  id: 'local',
  label: 'Local studio engine',
  isAI: false,
  sendsDataExternally: false,
  meta: () => ({ provider: 'local', isAI: false, at: nowIso() }),
  async generateText(prompt) {
    return `Local mode cannot write free-form text. Prompt was: “${prompt.slice(0, 120)}”. Connect an AI provider in Settings → AI for this.`
  },
  async chat(input, ctx) {
    return localChat(input, ctx)
  },
  async generateRecipe(brief) {
    return draftRecipe(brief)
  },
  async generateReelConcept(recipe, settings, ctx) {
    return { ...buildConcept(recipe, settings, ctx.profile.name), meta: localProvider.meta() }
  },
  async generateShotlist(recipe, settings) {
    return buildShotlist(recipe, settings)
  },
  async generateHooks(recipe, types) {
    return buildHooks(recipe, types, hookVariant++)
  },
  async generateCaption(recipe, opts, ctx) {
    return buildCaption(recipe, opts, ctx.profile, ctx.brand, ctx.profile.units)
  },
  async stylingAdvice(recipe, ctx) {
    return buildStyling(recipe, ctx.profile, ctx.kitchen)
  },
  async analyzeImage() {
    return { supported: false, text: 'Image analysis needs an AI provider. In local mode, please transcribe or describe the image manually.' }
  },
  async analyzeVideo() {
    return { supported: false, text: 'Automatic clip analysis needs an AI vision provider and is not available in local mode.' }
  },
}
