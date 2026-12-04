import type {
  AIConversation, BrandKit, Caption, ChatAction, ChatMessage, Difficulty, GenMeta, HookType, IdeaCard, InventoryItem, KitchenItem,
  PerformanceRecord, Recipe, RecipeCategory, ReelConcept, ReelProject, ReelSettings, Shot, UserProfile,
} from '@/data/schema'

/** Everything a provider may use to personalise output. Built from local data only. */
export interface AIContext {
  profile: UserProfile
  brand: BrandKit
  recipes: Recipe[]
  reels: ReelProject[]
  shots?: Shot[]
  performance: PerformanceRecord[]
  kitchen: KitchenItem[]
  inventory: InventoryItem[]
  today: string
}

export interface RecipeBrief {
  theme: string
  mainIngredients: string[]
  category: RecipeCategory
  servings: number
  maxMinutes?: number
  budget?: number
  difficulty: Difficulty
  style: string
  restrictions: string[]
}

export type RecipeDraft = Pick<Recipe, 'title' | 'description' | 'categories' | 'servings' | 'prepMin' | 'cookMin' | 'restMin' | 'difficulty' | 'ingredients' | 'steps' | 'tips' | 'substitutions' | 'tags' | 'notes'>

export type ShotDraft = Pick<Shot, 'title' | 'description' | 'angle' | 'shotType' | 'movement' | 'durationSec' | 'fps' | 'lighting' | 'instructions' | 'note' | 'phase' | 'setup' | 'stepRef'>

export interface HookDraft {
  type: HookType
  text: string
  visual: string
  durationSec: number
  shotType: string
  why: string
}

export interface CaptionOptions {
  language: 'en' | 'cs'
  tone: 'warm' | 'playful' | 'elegant' | 'minimal' | 'educational'
  length: 'short' | 'medium' | 'long'
  emojiCount: number
  includeIngredients: boolean
  includeMethod: boolean
  hashtagCount: number
  useWritingStyle: boolean
  cta: 'save' | 'comment' | 'share' | 'follow' | 'link'
}

export interface StylingAdvice {
  summary: string
  sections: Array<{ title: string; items: string[] }>
  palette: Array<{ name: string; hex: string }>
  equipmentUsed: string[]
  missingEquipment: string[]
}

export interface ChatReply {
  content: string
  ideas?: IdeaCard[]
  actions?: ChatAction[]
}

export interface ChatInput {
  conversation: AIConversation
  message: ChatMessage
  attachedRecipes: Recipe[]
  attachedImages: Blob[]
}

export interface AnalysisResult {
  supported: boolean
  text: string
}

export interface AIProvider {
  readonly id: 'local' | 'anthropic'
  readonly label: string
  /** True only for real language-model providers. */
  readonly isAI: boolean
  /** True if calling the provider sends data off this device. */
  readonly sendsDataExternally: boolean
  meta(): GenMeta
  generateText(prompt: string, ctx: AIContext): Promise<string>
  chat(input: ChatInput, ctx: AIContext): Promise<ChatReply>
  generateRecipe(brief: RecipeBrief, ctx: AIContext): Promise<RecipeDraft>
  generateReelConcept(recipe: Recipe, settings: ReelSettings, ctx: AIContext): Promise<ReelConcept>
  generateShotlist(recipe: Recipe, settings: ReelSettings, ctx: AIContext): Promise<ShotDraft[]>
  generateHooks(recipe: Recipe, types: HookType[], ctx: AIContext): Promise<HookDraft[]>
  generateCaption(recipe: Recipe, opts: CaptionOptions, ctx: AIContext, reel?: ReelProject): Promise<Omit<Caption, 'meta'>>
  stylingAdvice(recipe: Recipe, ctx: AIContext): Promise<StylingAdvice>
  analyzeImage(image: Blob, prompt: string): Promise<AnalysisResult>
  analyzeVideo(name: string, durationSec?: number): Promise<AnalysisResult>
}
