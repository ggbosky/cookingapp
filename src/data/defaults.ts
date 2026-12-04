import type { AISettings, AppPrefs, BrandKit, UserProfile } from './schema'

const t0 = '1970-01-01T00:00:00.000Z'

export const DEFAULT_PROFILE: UserProfile = {
  id: 'profile',
  name: '',
  instagram: '',
  bio: '',
  uiLanguage: 'en',
  contentLanguage: 'en',
  timezone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Europe/Prague',
  units: 'metric',
  currency: 'CZK',
  defaultServings: 4,
  visualStyle: 'bright-airy',
  contentCategories: ['desserts', 'baking'],
  preferredRecipeTypes: ['quick', 'comfort food'],
  favoriteIngredients: [],
  avoidIngredients: [],
  equipment: ['Smartphone', 'Tripod'],
  preferredVideoLengthSec: 30,
  platforms: ['instagram'],
  onboardingCompleted: false,
  updatedAt: t0,
}

export const DEFAULT_BRAND: BrandKit = {
  id: 'brand',
  colors: [
    { name: 'Paper', hex: '#F7F5F0' },
    { name: 'Ink', hex: '#282720' },
    { name: 'Sage', hex: '#78836A' },
    { name: 'Clay', hex: '#B0705A' },
  ],
  headingFont: 'Cormorant Garamond',
  bodyFont: 'DM Sans',
  coverStyle: { font: 'Cormorant Garamond', textColor: '#FFFFFF', position: 'bottom', overlay: 0.35, uppercase: false, align: 'center' },
  photoStyle: 'Soft natural window light, warm neutrals, linen textures, shallow depth of field.',
  captionTone: 'warm',
  signOff: '',
  defaultHashtags: [],
  referenceAssetIds: [],
  notes: '',
  updatedAt: t0,
}

export const DEFAULT_AI: AISettings = {
  id: 'ai',
  provider: 'local',
  anthropicModel: 'claude-opus-5-5',
  allowImages: false,
  updatedAt: t0,
}

export const DEFAULT_PREFS: AppPrefs = {
  id: 'prefs',
  sidebarCollapsed: false,
  dismissedNotifications: [],
  plannerView: 'month',
  updatedAt: t0,
}

export const SETTINGS_DEFAULTS = {
  profile: DEFAULT_PROFILE,
  brand: DEFAULT_BRAND,
  ai: DEFAULT_AI,
  prefs: DEFAULT_PREFS,
}
export type SettingsKey = keyof typeof SETTINGS_DEFAULTS
