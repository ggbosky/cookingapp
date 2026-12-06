import { useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { Button, ChipInput, Field, Input, NumberInput, Section, Select, Segmented, Textarea, ToggleChips } from '@/components/ui'
import { AssetImage } from '@/components/shared/media'
import { MediaPicker } from '@/components/shared/pickers'
import { PLATFORMS, RECIPE_CATEGORIES, VISUAL_STYLES } from '@/data/schema'
import { labelize } from '@/lib/utils'
import { EQUIPMENT, STYLE_INFO, TYPES } from '@/features/onboarding/Onboarding'
import { useAutosaveSettings } from './useAutosave'
import { SaveState } from './Settings'
import { t, lang, setLang, LANGUAGES } from '@/i18n'

const CURRENCIES = ['CZK', 'EUR', 'USD', 'GBP', 'PLN', 'CHF']
const TIMEZONES = (() => { try { return (Intl as any).supportedValuesOf('timeZone') as string[] } catch { return ['Europe/Prague', 'Europe/London', 'America/New_York'] } })()

export function ProfileTab() {
  const { value: p, patch, status } = useAutosaveSettings('profile')
  const [pick, setPick] = useState(false)
  return (
    <div className="max-w-[760px] space-y-10">
      <div className="flex justify-end"><SaveState status={status} /></div>
      <Section title={t('You')}>
        <div className="mb-5 flex items-center gap-4">
          {p.avatarAssetId ? <AssetImage assetId={p.avatarAssetId} className="size-20 rounded-full" alt={t('Profile photo')} /> : <div className="grid size-20 place-items-center rounded-full bg-paper-2 font-display text-[30px] text-muted">{(p.name || '?')[0]}</div>}
          <div className="flex gap-2"><Button size="sm" icon={<ImagePlus />} onClick={() => setPick(true)}>{p.avatarAssetId ? t('Change photo') : t('Add photo')}</Button>{p.avatarAssetId && <Button size="sm" variant="ghost" icon={<X />} onClick={() => patch({ avatarAssetId: undefined })}>{t('Remove')}</Button>}</div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label={t('Name')}><Input value={p.name} onChange={(e) => patch({ name: e.target.value })} /></Field>
          <Field label={t('Instagram handle')}><Input value={p.instagram} onChange={(e) => patch({ instagram: e.target.value.replace(/\s/g, '') })} placeholder={t('@yourhandle')} /></Field>
          <Field label={t('TikTok handle')}><Input value={p.tiktok ?? ''} onChange={(e) => patch({ tiktok: e.target.value.replace(/\s/g, '') })} /></Field>
          <Field label={t('Contact email')} hint={t('Used on your media kit and invoices only.')}><Input type="email" value={p.contactEmail ?? ''} onChange={(e) => patch({ contactEmail: e.target.value })} /></Field>
          <Field label={t('Location')}><Input value={p.location ?? ''} onChange={(e) => patch({ location: e.target.value })} placeholder={t('Prague, CZ')} /></Field>
          <Field label={t('Audience')} hint={t('From Instagram Insights, for your media kit.')}><Input value={p.audience ?? ''} onChange={(e) => patch({ audience: e.target.value })} /></Field>
        </div>
        <Field className="mt-4" label={t('Bio')}><Textarea rows={3} value={p.bio} onChange={(e) => patch({ bio: e.target.value })} /></Field>
      </Section>
      <Section title={t('Content')} description={t('Used to personalise ideas, recipes, shotlists and captions.')}>
        <div className="space-y-5">
          <Field label={t('Categories')}><ToggleChips value={p.contentCategories} onChange={(v) => patch({ contentCategories: v })} options={RECIPE_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))} /></Field>
          <Field label={t('Recipe types')}><ToggleChips value={p.preferredRecipeTypes} onChange={(v) => patch({ preferredRecipeTypes: v })} options={TYPES.map((c) => ({ value: c, label: labelize(c) }))} /></Field>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t('Favourite ingredients')}><ChipInput value={p.favoriteIngredients} onChange={(v) => patch({ favoriteIngredients: v })} /></Field>
            <Field label={t('Avoided ingredients')}><ChipInput value={p.avoidIngredients} onChange={(v) => patch({ avoidIngredients: v })} /></Field>
          </div>
          <Field label={t('Equipment')}><ChipInput value={p.equipment} onChange={(v) => patch({ equipment: v })} suggestions={EQUIPMENT} /></Field>
          <Field label={t('Visual style')}>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
              {VISUAL_STYLES.map((s) => (
                <button key={s} onClick={() => patch({ visualStyle: s })} className={`rounded-xl border p-3 text-left transition ${p.visualStyle === s ? 'border-ink bg-white' : 'border-line hover:border-line-strong'}`}>
                  <div className="mb-2 flex gap-1">{STYLE_INFO[s]?.swatch.map((c) => <span key={c} className="h-4 flex-1 rounded" style={{ background: c }} />)}</div>
                  <div className="text-[13px] font-medium">{labelize(s)}</div>
                </button>
              ))}
            </div>
          </Field>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t('Preferred video length')}><NumberInput value={p.preferredVideoLengthSec} onChange={(v) => patch({ preferredVideoLengthSec: v ?? 30 })} min={5} max={180} suffix="s" /></Field>
            <Field label={t('Platforms')}><ToggleChips value={p.platforms} onChange={(v) => patch({ platforms: v })} options={PLATFORMS.map((c) => ({ value: c, label: labelize(c) }))} /></Field>
          </div>
        </div>
      </Section>
      <MediaPicker open={pick} onClose={() => setPick(false)} onPick={(a) => a[0] && patch({ avatarAssetId: a[0].id })} title={t('Profile photo')} />
    </div>
  )
}

export function PreferencesTab() {
  const { value: p, patch, status } = useAutosaveSettings('profile')
  return (
    <div className="max-w-[760px] space-y-10">
      <div className="flex justify-end"><SaveState status={status} /></div>
      <Section title={t('Language & units')}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label={t('App language')} hint={t('Changing the language reloads the app. Your data stays the same.')}><Segmented value={lang} onChange={setLang} options={LANGUAGES} /></Field>
          <Field label={t('Content language')} hint={t('Captions, hooks and generated recipes.')}><Segmented value={p.contentLanguage} onChange={(v) => patch({ contentLanguage: v })} options={[{ value: 'en', label: t('English') }, { value: 'cs', label: t('Čeština') }]} /></Field>
          <Field label={t('Units')}><Segmented value={p.units} onChange={(v) => patch({ units: v })} options={[{ value: 'metric', label: t('Metric (g, ml, °C)') }, { value: 'us', label: t('US (cups, oz, °F)') }]} /></Field>
          <Field label={t('Currency')}><Select value={p.currency} onChange={(e) => patch({ currency: e.target.value })} options={CURRENCIES.map((c) => ({ value: c, label: c }))} /></Field>
          <Field label={t('Default servings')}><NumberInput value={p.defaultServings} onChange={(v) => patch({ defaultServings: v ?? 4 })} min={1} max={50} /></Field>
          <Field label={t('Time zone')}><Select value={p.timezone} onChange={(e) => patch({ timezone: e.target.value })} options={TIMEZONES.map((tt) => ({ value: tt, label: tt }))} /></Field>
        </div>
      </Section>
    </div>
  )
}
