import type { AISettings, AppPrefs, BrandKit, UserProfile } from './schema'
import { lang, t } from '@/i18n'

const t0 = '1970-01-01T00:00:00.000Z'

export const DEFAULT_PROFILE: UserProfile = {
  id: 'profile',
  name: '',
  instagram: '',
  bio: '',
  uiLanguage: 'en',
  contentLanguage: lang === 'cs' ? 'cs' : 'en',
  timezone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Europe/Prague',
  units: 'metric',
  currency: 'CZK',
  defaultServings: 4,
  visualStyle: 'bright-airy',
  contentCategories: ['desserts', 'baking'],
  preferredRecipeTypes: ['quick', 'comfort food'],
  favoriteIngredients: [],
  avoidIngredients: [],
  equipment: [t('Smartphone'), t('Tripod')],
  preferredVideoLengthSec: 30,
  platforms: ['instagram'],
  onboardingCompleted: false,
  updatedAt: t0,
}

export const DEFAULT_BRAND: BrandKit = {
  id: 'brand',
  colors: [
    { name: t('Paper'), hex: '#F7F5F0' },
    { name: t('Ink'), hex: '#282720' },
    { name: t('Sage'), hex: '#78836A' },
    { name: t('Clay'), hex: '#B0705A' },
  ],
  headingFont: 'EB Garamond Variable',
  bodyFont: 'DM Sans',
  coverStyle: { font: 'EB Garamond Variable', textColor: '#FFFFFF', position: 'bottom', overlay: 0.35, uppercase: false, align: 'center' },
  photoStyle: t('Soft natural window light, warm neutrals, linen textures, shallow depth of field.'),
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
