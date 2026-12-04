import { useMemo } from 'react'
import { format } from 'date-fns'
import { getSettings, repo, useSettings } from '@/data/store'
import type { AISettings } from '@/data/schema'
import { AnthropicProvider } from './anthropic'
import { localProvider } from './local/provider'
import type { AIContext, AIProvider } from './types'

export * from './types'
export { localProvider }

export function providerFor(ai: AISettings): AIProvider {
  if (ai.provider === 'anthropic' && ai.anthropicApiKey && ai.consentAcceptedAt) {
    return new AnthropicProvider(ai.anthropicApiKey, ai.anthropicModel || 'claude-opus-5-5')
  }
  return localProvider
}

export function useAI(): AIProvider {
  const ai = useSettings('ai')
  return useMemo(() => providerFor(ai), [ai.provider, ai.anthropicApiKey, ai.anthropicModel, ai.consentAcceptedAt])
}

export async function getAI(): Promise<AIProvider> {
  return providerFor(await getSettings('ai'))
}

/** Builds the personalisation context from local data at call time. */
export async function buildContext(): Promise<AIContext> {
  const [profile, brand, recipes, reels, performance, kitchen, inventory] = await Promise.all([
    getSettings('profile'),
    getSettings('brand'),
    repo.all('recipes'),
    repo.all('reels'),
    repo.all('performance'),
    repo.all('kitchen'),
    repo.all('inventory'),
  ])
  // Demo analytics are sample numbers — never let them steer suggestions.
  return { profile, brand, recipes, reels, performance: performance.filter((p) => !p.isDemo), kitchen, inventory, today: format(new Date(), 'yyyy-MM-dd') }
}

/** Run with the configured provider; if it fails, the caller can choose to fall back explicitly. */
export async function withAI<T>(fn: (ai: AIProvider, ctx: AIContext) => Promise<T>): Promise<{ result: T; provider: AIProvider }> {
  const ai = await getAI()
  const ctx = await buildContext()
  return { result: await fn(ai, ctx), provider: ai }
}
