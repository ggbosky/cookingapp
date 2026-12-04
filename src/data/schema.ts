/**
 * Cookflow Studio — shared, typed data model.
 * Zod schemas are the single source of truth: TypeScript types are inferred
 * from them and the same schemas validate imported backups.
 */
import { z } from 'zod'

export const DATA_SCHEMA_VERSION = 1
export const APP_ID = 'cookflow-studio'

const iso = z.string()
const base = {
  id: z.string(),
  createdAt: iso,
  updatedAt: iso,
  isDemo: z.boolean().optional(),
}

/* ───────────────────────── Enums ───────────────────────── */

export const RECIPE_CATEGORIES = ['breakfast', 'lunch', 'dinner', 'desserts', 'snacks', 'drinks', 'baking', 'healthy', 'seasonal'] as const
export const RecipeCategory = z.enum(RECIPE_CATEGORIES)
export type RecipeCategory = z.infer<typeof RecipeCategory>

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const
export const Difficulty = z.enum(DIFFICULTIES)
export type Difficulty = z.infer<typeof Difficulty>

export const RECIPE_STATUSES = ['idea', 'draft', 'testing', 'ready', 'filmed', 'archived'] as const
export const RecipeStatus = z.enum(RECIPE_STATUSES)
export type RecipeStatus = z.infer<typeof RecipeStatus>

export const SHOPPING_CATEGORIES = ['vegetables', 'fruits', 'dairy', 'meat', 'bakery', 'dry-goods', 'spices', 'other'] as const
export const ShoppingCategory = z.enum(SHOPPING_CATEGORIES)
export type ShoppingCategory = z.infer<typeof ShoppingCategory>

export const CONTENT_STATUSES = ['idea', 'planned', 'shopping', 'ready_to_film', 'filming', 'editing', 'review', 'ready_to_publish', 'published'] as const
export const ContentStatus = z.enum(CONTENT_STATUSES)
export type ContentStatus = z.infer<typeof ContentStatus>

export const HOOK_TYPES = ['visual', 'text', 'curiosity', 'emotional', 'product', 'close-up'] as const
export const HookType = z.enum(HOOK_TYPES)
export type HookType = z.infer<typeof HookType>

export const CAMERA_ANGLES = ['top-down', '45-degree', 'eye-level', 'side', 'close-up', 'macro', 'over-shoulder', 'pov'] as const
export const CameraAngle = z.enum(CAMERA_ANGLES)
export type CameraAngle = z.infer<typeof CameraAngle>

export const SHOT_TYPES = ['wide', 'medium', 'close-up', 'macro', 'insert', 'hands', 'hero', 'b-roll'] as const
export const ShotType = z.enum(SHOT_TYPES)
export type ShotType = z.infer<typeof ShotType>

export const CAMERA_MOVES = ['static', 'slide', 'push-in', 'pull-out', 'pan', 'tilt', 'handheld', 'orbit'] as const
export const CameraMove = z.enum(CAMERA_MOVES)
export type CameraMove = z.infer<typeof CameraMove>

export const SHOT_PHASES = ['hook', 'ingredients', 'prep', 'cooking', 'baking', 'assembly', 'serving', 'final', 'b-roll'] as const
export const ShotPhase = z.enum(SHOT_PHASES)
export type ShotPhase = z.infer<typeof ShotPhase>

export const SHOT_STATUSES = ['todo', 'done', 'retake', 'skipped'] as const
export const ShotStatus = z.enum(SHOT_STATUSES)
export type ShotStatus = z.infer<typeof ShotStatus>

export const FOOTAGE_CATEGORIES = ['hook', 'ingredients', 'preparation', 'cooking', 'baking', 'serving', 'final', 'b-roll'] as const
export const FootageCategory = z.enum(FOOTAGE_CATEGORIES)
export type FootageCategory = z.infer<typeof FootageCategory>

export const MEDIA_CATEGORIES = ['raw', 'final', 'photo', 'cover', 'b-roll', 'logo', 'brand', 'moodboard', 'kitchen', 'inspiration', 'reference', 'audio'] as const
export const MediaCategory = z.enum(MEDIA_CATEGORIES)
export type MediaCategory = z.infer<typeof MediaCategory>

export const COLLAB_STATUSES = ['new', 'negotiating', 'confirmed', 'in_progress', 'delivered', 'paid'] as const
export const CollabStatus = z.enum(COLLAB_STATUSES)
export type CollabStatus = z.infer<typeof CollabStatus>

export const KITCHEN_ITEM_TYPES = ['plate', 'bowl', 'glass', 'cutlery', 'board', 'surface', 'background', 'linen', 'prop', 'cookware', 'appliance', 'light', 'tripod', 'camera'] as const
export const KitchenItemType = z.enum(KITCHEN_ITEM_TYPES)
export type KitchenItemType = z.infer<typeof KitchenItemType>

export const VISUAL_STYLES = ['bright-airy', 'dark-moody', 'rustic', 'minimal', 'colorful', 'editorial'] as const
export const VisualStyle = z.enum(VISUAL_STYLES)
export type VisualStyle = z.infer<typeof VisualStyle>

export const PLATFORMS = ['instagram', 'tiktok', 'youtube', 'pinterest', 'web'] as const
export const Platform = z.enum(PLATFORMS)
export type Platform = z.infer<typeof Platform>

/* ───────────────────────── Settings singletons ───────────────────────── */

export const WritingStyle = z.object({
  samples: z.array(z.string()),
  avgLength: z.number(),
  avgSentenceLength: z.number(),
  emojiPerCaption: z.number(),
  topEmojis: z.array(z.string()),
  exclamationRate: z.number(),
  questionRate: z.number(),
  usesLineBreaks: z.boolean(),
  avgHashtags: z.number(),
  commonOpeners: z.array(z.string()),
  commonClosers: z.array(z.string()),
  language: z.enum(['en', 'cs', 'mixed']),
  analyzedAt: iso,
})
export type WritingStyle = z.infer<typeof WritingStyle>

export const UserProfile = z.object({
  id: z.literal('profile'),
  name: z.string(),
  avatarAssetId: z.string().optional(),
  instagram: z.string(),
  tiktok: z.string().optional(),
  bio: z.string(),
  contactEmail: z.string().optional(),
  location: z.string().optional(),
  uiLanguage: z.enum(['en']),
  contentLanguage: z.enum(['en', 'cs']),
  timezone: z.string(),
  units: z.enum(['metric', 'us']),
  currency: z.string(),
  defaultServings: z.number(),
  visualStyle: VisualStyle,
  contentCategories: z.array(z.string()),
  preferredRecipeTypes: z.array(z.string()),
  favoriteIngredients: z.array(z.string()),
  avoidIngredients: z.array(z.string()),
  equipment: z.array(z.string()),
  preferredVideoLengthSec: z.number(),
  platforms: z.array(Platform),
  audience: z.string().optional(),
  writingStyle: WritingStyle.optional(),
  onboardingCompleted: z.boolean(),
  updatedAt: iso,
})
export type UserProfile = z.infer<typeof UserProfile>

export const CoverStyle = z.object({
  font: z.string(),
  textColor: z.string(),
  position: z.enum(['top', 'center', 'bottom']),
  overlay: z.number(),
  uppercase: z.boolean(),
  align: z.enum(['left', 'center']),
})
export type CoverStyle = z.infer<typeof CoverStyle>

export const BrandKit = z.object({
  id: z.literal('brand'),
  logoAssetId: z.string().optional(),
  colors: z.array(z.object({ name: z.string(), hex: z.string() })),
  headingFont: z.string(),
  bodyFont: z.string(),
  coverStyle: CoverStyle,
  photoStyle: z.string(),
  captionTone: z.enum(['warm', 'playful', 'elegant', 'minimal', 'educational']),
  signOff: z.string(),
  defaultHashtags: z.array(z.string()),
  referenceAssetIds: z.array(z.string()),
  notes: z.string(),
  mediaKit: z
    .object({
      headline: z.string(),
      audience: z.string(),
      rates: z.array(z.object({ label: z.string(), price: z.string() })),
      showcaseRecordIds: z.array(z.string()),
      partners: z.string(),
    })
    .optional(),
  updatedAt: iso,
})
export type BrandKit = z.infer<typeof BrandKit>

export const AI_PROVIDER_IDS = ['local', 'anthropic'] as const
export const AISettings = z.object({
  id: z.literal('ai'),
  provider: z.enum(AI_PROVIDER_IDS),
  anthropicApiKey: z.string().optional(),
  anthropicModel: z.string(),
  allowImages: z.boolean(),
  consentAcceptedAt: z.string().optional(),
  updatedAt: iso,
})
export type AISettings = z.infer<typeof AISettings>

export const AppPrefs = z.object({
  id: z.literal('prefs'),
  sidebarCollapsed: z.boolean(),
  lastBackupAt: z.string().optional(),
  dismissedNotifications: z.array(z.string()),
  plannerView: z.enum(['month', 'week', 'agenda', 'board']),
  updatedAt: iso,
})
export type AppPrefs = z.infer<typeof AppPrefs>

export const SettingsRecord = z.union([UserProfile, BrandKit, AISettings, AppPrefs])
export type SettingsRecord = z.infer<typeof SettingsRecord>

/* ───────────────────────── Recipes ───────────────────────── */

export const Ingredient = z.object({
  id: z.string(),
  name: z.string(),
  quantity: z.number().nullable(),
  unit: z.string(),
  note: z.string().optional(),
  group: z.string().optional(),
  cost: z.number().optional(),
  category: ShoppingCategory.optional(),
  optional: z.boolean().optional(),
})
export type Ingredient = z.infer<typeof Ingredient>

export const RecipeStep = z.object({
  id: z.string(),
  text: z.string(),
  durationMin: z.number().optional(),
  tempC: z.number().optional(),
})
export type RecipeStep = z.infer<typeof RecipeStep>

export const Nutrition = z.object({
  kcal: z.number().optional(),
  protein: z.number().optional(),
  carbs: z.number().optional(),
  fat: z.number().optional(),
})

export const Recipe = z.object({
  ...base,
  title: z.string().min(1),
  description: z.string(),
  coverAssetId: z.string().optional(),
  categories: z.array(RecipeCategory),
  servings: z.number().min(1),
  prepMin: z.number(),
  cookMin: z.number(),
  restMin: z.number().optional(),
  difficulty: Difficulty,
  ingredients: z.array(Ingredient),
  steps: z.array(RecipeStep),
  nutrition: Nutrition.optional(),
  notes: z.string(),
  tips: z.array(z.string()),
  substitutions: z.array(z.object({ ingredient: z.string(), options: z.array(z.string()) })),
  tags: z.array(z.string()),
  status: RecipeStatus,
  favorite: z.boolean(),
  filmingCost: z.number().optional(),
  source: z.object({ type: z.enum(['manual', 'ai', 'local-engine', 'import-text', 'import-photo', 'inspiration', 'note']), ref: z.string().optional() }),
  needsVerification: z.boolean().optional(),
  history: z.array(z.object({ at: iso, summary: z.string() })),
})
export type Recipe = z.infer<typeof Recipe>

export const RecipeCollection = z.object({
  ...base,
  name: z.string().min(1),
  description: z.string(),
  recipeIds: z.array(z.string()),
})
export type RecipeCollection = z.infer<typeof RecipeCollection>

export const PriceEntry = z.object({
  ...base,
  name: z.string(),
  unit: z.enum(['kg', 'l', 'pc']),
  price: z.number(),
})
export type PriceEntry = z.infer<typeof PriceEntry>

/* ───────────────────────── Reels ───────────────────────── */

export const ReelSettings = z.object({
  platform: Platform,
  targetLengthSec: z.number(),
  videoType: z.enum(['tutorial', 'asmr', 'pov', 'storytime', 'quick-tip', 'hands-only', 'before-after']),
  editStyle: z.enum(['fast-cuts', 'smooth', 'asmr-slow', 'jump-cuts']),
  pace: z.enum(['slow', 'medium', 'fast']),
  hookStyle: HookType,
  orientation: z.enum(['9:16', '4:5', '1:1', '16:9']),
  visualStyle: VisualStyle,
})
export type ReelSettings = z.infer<typeof ReelSettings>

export const GenMeta = z.object({
  provider: z.string(),
  isAI: z.boolean(),
  at: iso,
})
export type GenMeta = z.infer<typeof GenMeta>

export const ReelConcept = z.object({
  title: z.string(),
  idea: z.string(),
  concept: z.string(),
  hook: z.string(),
  openingScene: z.string(),
  structure: z.array(z.string()),
  closingScene: z.string(),
  cta: z.string(),
  recommendedLengthSec: z.number(),
  meta: GenMeta.optional(),
})
export type ReelConcept = z.infer<typeof ReelConcept>

export const Scene = z.object({
  id: z.string(),
  shotId: z.string().optional(),
  title: z.string(),
  onScreenText: z.string(),
  voiceover: z.string().optional(),
  durationSec: z.number(),
})
export type Scene = z.infer<typeof Scene>

export const Caption = z.object({
  text: z.string(),
  short: z.string(),
  hashtags: z.array(z.string()),
  language: z.enum(['en', 'cs']),
  tone: z.string(),
  meta: GenMeta.optional(),
})
export type Caption = z.infer<typeof Caption>

export const CoverConfig = z.object({
  sourceAssetId: z.string().optional(),
  zoom: z.number(),
  offsetX: z.number(),
  offsetY: z.number(),
  text: z.string(),
  subtext: z.string(),
  font: z.string(),
  textColor: z.string(),
  position: z.enum(['top', 'center', 'bottom']),
  align: z.enum(['left', 'center']),
  overlay: z.number(),
  uppercase: z.boolean(),
  size: z.number(),
})
export type CoverConfig = z.infer<typeof CoverConfig>

export const TimelineClip = z.object({
  id: z.string(),
  assetId: z.string(),
  inSec: z.number(),
  outSec: z.number(),
  speed: z.number(),
  muted: z.boolean(),
})
export type TimelineClip = z.infer<typeof TimelineClip>

export const TextLayer = z.object({
  id: z.string(),
  text: z.string(),
  startSec: z.number(),
  endSec: z.number(),
  position: z.enum(['top', 'center', 'bottom']),
  size: z.number(),
  color: z.string(),
  background: z.boolean(),
})
export type TextLayer = z.infer<typeof TextLayer>

export const EditProject = z.object({
  clips: z.array(TimelineClip),
  texts: z.array(TextLayer),
  fps: z.union([z.literal(30), z.literal(60)]),
  targetLengthSec: z.number(),
})
export type EditProject = z.infer<typeof EditProject>

export const ReelProject = z.object({
  ...base,
  title: z.string().min(1),
  recipeId: z.string().optional(),
  status: ContentStatus,
  settings: ReelSettings,
  concept: ReelConcept.optional(),
  storyboard: z.array(Scene),
  caption: Caption.optional(),
  cover: CoverConfig.optional(),
  coverAssetId: z.string().optional(),
  edit: EditProject.optional(),
  deadline: z.string().optional(),
  filmingDate: z.string().optional(),
  publishDate: z.string().optional(),
  publishedUrl: z.string().optional(),
  collaborationId: z.string().optional(),
  notes: z.string(),
  filmingNotes: z.string(),
  filmingElapsedSec: z.number().optional(),
})
export type ReelProject = z.infer<typeof ReelProject>

export const Shot = z.object({
  ...base,
  reelId: z.string(),
  title: z.string(),
  description: z.string(),
  angle: CameraAngle,
  shotType: ShotType,
  movement: CameraMove,
  durationSec: z.number(),
  fps: z.number(),
  lighting: z.string(),
  instructions: z.string(),
  note: z.string(),
  phase: ShotPhase,
  setup: z.string(),
  referenceAssetId: z.string().optional(),
  finalOrder: z.number(),
  filmingOrder: z.number(),
  status: ShotStatus,
  takeNote: z.string(),
  doneAt: z.string().optional(),
  stepRef: z.string().optional(),
})
export type Shot = z.infer<typeof Shot>

export const HookIdea = z.object({
  ...base,
  type: HookType,
  text: z.string(),
  visual: z.string(),
  durationSec: z.number(),
  shotType: z.string(),
  why: z.string(),
  recipeId: z.string().optional(),
  reelId: z.string().optional(),
  favorite: z.boolean(),
  meta: GenMeta.optional(),
})
export type HookIdea = z.infer<typeof HookIdea>

/* ───────────────────────── Media ───────────────────────── */

export const StorageRef = z.object({
  type: z.enum(['opfs', 'idb', 'url', 'external']),
  ref: z.string(),
})
export type StorageRef = z.infer<typeof StorageRef>

export const MediaAsset = z.object({
  ...base,
  name: z.string(),
  kind: z.enum(['video', 'image', 'audio', 'other']),
  mime: z.string(),
  size: z.number(),
  width: z.number().optional(),
  height: z.number().optional(),
  durationSec: z.number().optional(),
  category: MediaCategory,
  footageCategory: FootageCategory.optional(),
  tags: z.array(z.string()),
  collection: z.string().optional(),
  recipeId: z.string().optional(),
  reelId: z.string().optional(),
  shotId: z.string().optional(),
  status: z.enum(['new', 'reviewed', 'selected', 'unusable', 'used']),
  favorite: z.boolean(),
  notes: z.string(),
  markers: z.array(z.object({ id: z.string(), inSec: z.number(), outSec: z.number(), label: z.string() })),
  thumbnail: z.string().optional(),
  storage: StorageRef,
  attribution: z.string().optional(),
  capturedAt: z.string().optional(),
})
export type MediaAsset = z.infer<typeof MediaAsset>

/* ───────────────────────── Planning ───────────────────────── */

export const BatchSlot = z.object({
  id: z.string(),
  start: z.number(), // minutes from day start
  duration: z.number(),
  title: z.string(),
  detail: z.string(),
  kind: z.enum(['shopping', 'prep', 'cook', 'passive', 'film', 'setup', 'cleanup', 'break']),
  recipeIds: z.array(z.string()),
})
export type BatchSlot = z.infer<typeof BatchSlot>

export const ContentPlan = z.object({
  ...base,
  name: z.string().min(1),
  description: z.string(),
  kind: z.enum(['plan', 'batch-day']),
  date: z.string().optional(),
  startTime: z.string().optional(),
  reelIds: z.array(z.string()),
  recipeIds: z.array(z.string()),
  schedule: z.array(BatchSlot),
})
export type ContentPlan = z.infer<typeof ContentPlan>

export const CalendarEvent = z.object({
  ...base,
  title: z.string().min(1),
  date: z.string(),
  time: z.string().optional(),
  type: z.enum(['filming', 'publish', 'deadline', 'shopping', 'collab', 'other']),
  reelId: z.string().optional(),
  collaborationId: z.string().optional(),
  notes: z.string(),
  done: z.boolean(),
})
export type CalendarEvent = z.infer<typeof CalendarEvent>

/* ───────────────────────── Inspiration ───────────────────────── */

export const InspirationItem = z.object({
  ...base,
  title: z.string().min(1),
  kind: z.enum(['image', 'link', 'text']),
  url: z.string().optional(),
  platform: Platform.optional(),
  assetId: z.string().optional(),
  source: z.string(),
  note: z.string(),
  categories: z.array(z.string()),
  tags: z.array(z.string()),
  status: z.enum(['new', 'exploring', 'used', 'archived']),
  linkedRecipeId: z.string().optional(),
  linkedReelId: z.string().optional(),
})
export type InspirationItem = z.infer<typeof InspirationItem>

export const MoodItem = z.object({
  id: z.string(),
  kind: z.enum(['image', 'note', 'palette', 'text', 'link']),
  assetId: z.string().optional(),
  text: z.string().optional(),
  colors: z.array(z.string()).optional(),
  url: z.string().optional(),
  wide: z.boolean().optional(),
})
export type MoodItem = z.infer<typeof MoodItem>

export const Moodboard = z.object({
  ...base,
  name: z.string().min(1),
  description: z.string(),
  items: z.array(MoodItem),
  recipeId: z.string().optional(),
  reelId: z.string().optional(),
})
export type Moodboard = z.infer<typeof Moodboard>

/* ───────────────────────── Growth ───────────────────────── */

export const PerformanceRecord = z.object({
  ...base,
  title: z.string().min(1),
  reelId: z.string().optional(),
  recipeId: z.string().optional(),
  url: z.string().optional(),
  platform: Platform,
  publishedAt: z.string(),
  views: z.number(),
  reach: z.number(),
  likes: z.number(),
  comments: z.number(),
  saves: z.number(),
  shares: z.number(),
  followersGained: z.number(),
  avgWatchTimeSec: z.number(),
  videoLengthSec: z.number(),
  hookType: HookType.optional(),
  category: RecipeCategory.optional(),
  coverStyle: z.string().optional(),
  notes: z.string(),
})
export type PerformanceRecord = z.infer<typeof PerformanceRecord>

export const GrowthSnapshot = z.object({
  ...base,
  date: z.string(),
  followers: z.number(),
  notes: z.string().optional(),
})
export type GrowthSnapshot = z.infer<typeof GrowthSnapshot>

export const GOAL_METRICS = ['followers', 'monthly_views', 'monthly_reels', 'avg_engagement', 'monthly_saves'] as const
export const Goal = z.object({
  ...base,
  title: z.string().min(1),
  metric: z.enum(GOAL_METRICS),
  target: z.number(),
  deadline: z.string().optional(),
  achievedAt: z.string().optional(),
})
export type Goal = z.infer<typeof Goal>

export const Experiment = z.object({
  ...base,
  title: z.string().min(1),
  hypothesis: z.string(),
  variable: z.string(),
  variants: z.array(z.object({ id: z.string(), name: z.string(), description: z.string(), recordIds: z.array(z.string()) })),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  metric: z.enum(['views', 'saves', 'shares', 'engagement', 'avgWatchTimeSec', 'followersGained']),
  status: z.enum(['planned', 'running', 'done']),
  conclusion: z.string(),
})
export type Experiment = z.infer<typeof Experiment>

export const Collaboration = z.object({
  ...base,
  brand: z.string().min(1),
  contactName: z.string(),
  email: z.string(),
  product: z.string(),
  fee: z.number(),
  deadline: z.string().optional(),
  videosRequired: z.number(),
  storiesRequired: z.number(),
  terms: z.string(),
  status: CollabStatus,
  invoices: z.array(z.object({ id: z.string(), number: z.string(), amount: z.number(), issuedAt: z.string(), dueAt: z.string().optional(), paid: z.boolean() })),
  results: z.string(),
  reelIds: z.array(z.string()),
})
export type Collaboration = z.infer<typeof Collaboration>

/* ───────────────────────── Kitchen ───────────────────────── */

export const ShoppingItem = z.object({
  ...base,
  name: z.string().min(1),
  quantity: z.number().nullable(),
  unit: z.string(),
  category: ShoppingCategory,
  checked: z.boolean(),
  recipeIds: z.array(z.string()),
  manual: z.boolean(),
  estCost: z.number().optional(),
  note: z.string().optional(),
})
export type ShoppingItem = z.infer<typeof ShoppingItem>

export const InventoryItem = z.object({
  ...base,
  name: z.string().min(1),
  quantity: z.number().nullable(),
  unit: z.string(),
  expiresAt: z.string().optional(),
  category: ShoppingCategory,
  note: z.string(),
})
export type InventoryItem = z.infer<typeof InventoryItem>

export const KitchenItem = z.object({
  ...base,
  name: z.string().min(1),
  type: KitchenItemType,
  color: z.string(),
  material: z.string(),
  assetId: z.string().optional(),
  notes: z.string(),
})
export type KitchenItem = z.infer<typeof KitchenItem>

/* ───────────────────────── AI ───────────────────────── */

export const IdeaCard = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  category: RecipeCategory.optional(),
  keyIngredients: z.array(z.string()),
  hook: z.string().optional(),
  recipeId: z.string().optional(),
})
export type IdeaCard = z.infer<typeof IdeaCard>

export const ChatAction = z.object({
  id: z.string(),
  label: z.string(),
  kind: z.enum(['open-recipe', 'open-reel', 'create-reel', 'create-recipe-from-idea', 'scale-recipe', 'plan-week', 'navigate']),
  payload: z.record(z.string(), z.any()),
})
export type ChatAction = z.infer<typeof ChatAction>

export const ChatMessage = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  createdAt: iso,
  provider: z.string().optional(),
  isAI: z.boolean().optional(),
  attachments: z.array(z.object({ type: z.enum(['recipe', 'image']), id: z.string(), label: z.string() })).optional(),
  ideas: z.array(IdeaCard).optional(),
  actions: z.array(ChatAction).optional(),
  error: z.boolean().optional(),
})
export type ChatMessage = z.infer<typeof ChatMessage>

export const AIConversation = z.object({
  ...base,
  title: z.string(),
  messages: z.array(ChatMessage),
  pinned: z.boolean().optional(),
})
export type AIConversation = z.infer<typeof AIConversation>

export const AIInsight = z.object({
  ...base,
  text: z.string(),
  kind: z.enum(['performance', 'planning', 'recipe', 'growth']),
  provider: z.string(),
  dismissed: z.boolean(),
})
export type AIInsight = z.infer<typeof AIInsight>

/* ───────────────────────── Table registry ───────────────────────── */

export const TABLE_SCHEMAS = {
  settings: SettingsRecord,
  recipes: Recipe,
  collections: RecipeCollection,
  prices: PriceEntry,
  reels: ReelProject,
  shots: Shot,
  hooks: HookIdea,
  media: MediaAsset,
  plans: ContentPlan,
  events: CalendarEvent,
  inspiration: InspirationItem,
  moodboards: Moodboard,
  performance: PerformanceRecord,
  growth: GrowthSnapshot,
  goals: Goal,
  experiments: Experiment,
  collaborations: Collaboration,
  shopping: ShoppingItem,
  inventory: InventoryItem,
  kitchen: KitchenItem,
  conversations: AIConversation,
  insights: AIInsight,
} as const

export type TableName = keyof typeof TABLE_SCHEMAS
export const TABLE_NAMES = Object.keys(TABLE_SCHEMAS) as TableName[]
export type TableRow<T extends TableName> = z.infer<(typeof TABLE_SCHEMAS)[T]>
