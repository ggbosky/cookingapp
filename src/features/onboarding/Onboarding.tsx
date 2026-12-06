import { useState } from 'react'
import { useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Database, Sparkles } from 'lucide-react'
import { Button, ChipInput, Field, Input, Segmented, Textarea, ToggleChips } from '@/components/ui'
import { saveSettings, useSettings } from '@/data/store'
import { PLATFORMS, RECIPE_CATEGORIES, VISUAL_STYLES, type UserProfile } from '@/data/schema'
import { seedDemo } from '@/data/demo/seed'
import { requestPersistentStorage } from '@/data/storage/files'
import { Logo } from '@/components/layout/Sidebar'
import { cn, labelize } from '@/lib/utils'
import { toast } from '@/stores/ui'
import { staticUrl } from '@/data/storage/files'
import { t, lang, setLang, LANGUAGES } from '@/i18n'

export const STYLE_INFO: Record<string, { desc: string; swatch: string[] }> = {
  'bright-airy': { desc: t('Window light, white surfaces, soft shadows'), swatch: ['#FFFFFF', '#F3EFE7', '#D9D2C3'] },
  'dark-moody': { desc: t('Low-key light, deep shadows, dark props'), swatch: ['#2B2622', '#4A3F37', '#A1866A'] },
  rustic: { desc: t('Wood, linen, crumbs, honest textures'), swatch: ['#8A6A4F', '#D8C3A5', '#EFE6D8'] },
  minimal: { desc: t('Clean lines, negative space, one hero'), swatch: ['#F7F7F5', '#E2E2DE', '#282720'] },
  colorful: { desc: t('Bold backgrounds, saturated produce'), swatch: ['#F2C14E', '#F78154', '#5FAD56'] },
  editorial: { desc: t('Magazine composition, styled props'), swatch: ['#EFEBE3', '#78836A', '#B0705A'] },
}

export const EQUIPMENT = ['Smartphone', 'Mirrorless camera', 'Tripod', 'Overhead arm', 'Gimbal', 'LED panel', 'Softbox', 'Reflector', 'Clip-on mic', 'Macro lens', 'Stand mixer', 'Blender'].map((e) => t(e))
export const TYPES = ['quick', 'comfort food', 'healthy', 'no-bake', 'one-pan', 'budget', 'meal prep', 'vegetarian', 'vegan', 'gluten-free', 'seasonal', 'fancy']

export default function Onboarding() {
  const nav = useNavigate()
  const saved = useSettings('profile')
  const [p, setP] = useState<UserProfile>(saved)
  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof UserProfile>(k: K, v: UserProfile[K]) => setP((x) => ({ ...x, [k]: v }))

  const finish = async (withDemo: boolean) => {
    setBusy(true)
    try {
      if (withDemo) await seedDemo()
      await saveSettings('profile', { ...p, onboardingCompleted: true })
      requestPersistentStorage().catch(() => {})
      toast.success(withDemo ? t('Studio ready — demo content added') : t('Studio ready'), withDemo ? t('Demo items are marked “Demo” and can be removed in Settings → Data.') : undefined)
      nav('/', { replace: true })
    } catch (e) {
      toast.error(t('Setup could not finish'), String((e as Error)?.message ?? e))
    } finally {
      setBusy(false)
    }
  }

  const steps: Array<{ eyebrow: string; title: string; body: React.ReactNode; valid?: boolean }> = [
    {
      eyebrow: t('Welcome'),
      title: t('Your kitchen is your studio.'),
      body: (
        <div className="space-y-4 text-[14.5px] leading-relaxed text-ink-2">
          <p>{t('Cookflow Studio helps you go from recipe idea to published Reel: recipes, shotlists, filming, editing, planning and results — in one calm workspace.')}</p>
          <ul className="space-y-2.5">
            {[t('Everything is stored locally in this browser. Nothing is uploaded anywhere.'), t('Works offline and without an AI account. Optional AI can be connected later.'), t('Export a full backup anytime — browser data does not sync between devices.')].map((tt) => (
              <li key={tt} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-sage" />{tt}</li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <span className="font-meta text-[12.5px] text-muted">{t('App language')}</span>
            <Segmented size="sm" value={lang} onChange={setLang} options={LANGUAGES} />
          </div>
          <p className="text-[13px] text-muted">{t('10 short steps · about 2 minutes · every step can be skipped.')}</p>
        </div>
      ),
    },
    {
      eyebrow: t('Step 2 · Profile'),
      title: t('What should we call you?'),
      body: (
        <div className="grid gap-4">
          <Field label={t('Your name')}><Input value={p.name} onChange={(e) => set('name', e.target.value)} placeholder={t('e.g. Anna')} autoFocus /></Field>
          <Field label={t('Instagram handle')} hint={t('Only used on your covers and media kit. Cookflow does not connect to Instagram.')}>
            <Input value={p.instagram} onChange={(e) => set('instagram', e.target.value.replace(/^@/, ''))} leading={<span className="text-muted">@</span>} placeholder="yourhandle" />
          </Field>
          <Field label={t('Short bio (optional)')}><Textarea rows={2} value={p.bio} onChange={(e) => set('bio', e.target.value)} placeholder={t('Simple desserts with a twist, filmed in a tiny Prague kitchen.')} /></Field>
        </div>
      ),
    },
    {
      eyebrow: t('Step 3 · Content'),
      title: t('What do you mostly create?'),
      body: (
        <div className="space-y-5">
          <ToggleChips value={p.contentCategories} onChange={(v) => set('contentCategories', v)} options={RECIPE_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))} />
          <Field label={t('Recipe types you love')}><ToggleChips value={p.preferredRecipeTypes} onChange={(v) => set('preferredRecipeTypes', v)} options={TYPES.map((tt) => ({ value: tt, label: labelize(tt) }))} /></Field>
        </div>
      ),
    },
    {
      eyebrow: t('Step 4 · Ingredients'),
      title: t('Your signature ingredients'),
      body: (
        <div className="grid gap-5">
          <Field label={t('Favourite ingredients')} hint={t('Used to personalise ideas and recipes.')}><ChipInput value={p.favoriteIngredients} onChange={(v) => set('favoriteIngredients', v)} suggestions={[t('pistachio'), t('chocolate'), t('strawberries'), t('matcha'), t('cinnamon'), t('lemon'), t('mascarpone'), t('garlic'), t('parmesan')]} /></Field>
          <Field label={t('Ingredients to avoid')} hint={t('Allergies or things you never cook — ideas will skip them.')}><ChipInput value={p.avoidIngredients} onChange={(v) => set('avoidIngredients', v)} suggestions={[t('nuts'), t('gluten'), t('lactose'), t('pork'), t('coriander'), t('mushrooms')]} /></Field>
        </div>
      ),
    },
    {
      eyebrow: t('Step 5 · Equipment'),
      title: t('What do you film with?'),
      body: <ToggleChips value={p.equipment} onChange={(v) => set('equipment', v)} options={EQUIPMENT.map((e) => ({ value: e, label: e }))} />,
    },
    {
      eyebrow: t('Step 6 · Visual style'),
      title: t('Which look feels like you?'),
      body: (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {VISUAL_STYLES.map((s) => (
            <button key={s} onClick={() => set('visualStyle', s)} className={cn('rounded-[14px] border bg-white p-3.5 text-left transition-all', p.visualStyle === s ? 'border-ink shadow-[var(--shadow-soft)]' : 'border-line hover:border-line-strong')}>
              <div className="mb-3 flex h-10 overflow-hidden rounded-lg">{STYLE_INFO[s].swatch.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</div>
              <div className="font-meta text-[13px] font-semibold">{labelize(s)}</div>
              <div className="mt-0.5 text-[12px] leading-snug text-muted">{STYLE_INFO[s].desc}</div>
            </button>
          ))}
        </div>
      ),
    },
    {
      eyebrow: t('Step 7 · Video length'),
      title: t('How long are your Reels usually?'),
      body: (
        <Segmented value={String(p.preferredVideoLengthSec)} onChange={(v) => set('preferredVideoLengthSec', Number(v))} options={['15', '20', '30', '45', '60', '90'].map((v) => ({ value: v, label: `${v} s` }))} />
      ),
    },
    {
      eyebrow: t('Step 8 · Platforms'),
      title: t('Where do you publish?'),
      body: <ToggleChips value={p.platforms} onChange={(v) => set('platforms', v)} options={PLATFORMS.filter((x) => x !== 'web').map((x) => ({ value: x, label: labelize(x) }))} />,
    },
    {
      eyebrow: t('Step 9 · Language & units'),
      title: t('Language and measurements'),
      body: (
        <div className="grid gap-5">
          <Field label={t('Caption language')}><Segmented value={p.contentLanguage} onChange={(v) => set('contentLanguage', v)} options={[{ value: 'en', label: t('English') }, { value: 'cs', label: t('Čeština') }]} /></Field>
          <Field label={t('Units')}><Segmented value={p.units} onChange={(v) => set('units', v)} options={[{ value: 'metric', label: t('Metric (g, ml)') }, { value: 'us', label: t('US (cups, oz)') }]} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t('Currency')}><Input value={p.currency} maxLength={3} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></Field>
            <Field label={t('Default servings')}><Input type="number" min={1} max={50} value={p.defaultServings} onChange={(e) => set('defaultServings', Math.max(1, Number(e.target.value) || 1))} /></Field>
          </div>
        </div>
      ),
    },
    {
      eyebrow: t('Step 10 · Start'),
      title: t('How would you like to start?'),
      body: (
        <div className="grid gap-3 md:grid-cols-2">
          <button disabled={busy} onClick={() => finish(true)} className="group overflow-hidden rounded-[16px] border border-line bg-white text-left transition-all hover:border-ink hover:shadow-[var(--shadow-lift)]">
            <img src={staticUrl('demo/tiramisu.jpg')} alt="" className="h-32 w-full object-cover" onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} />
            <div className="p-4">
              <div className="flex items-center gap-2 font-meta text-[14px] font-bold"><Sparkles className="size-4 text-sage" />{' '}{t('Explore with demo content')}</div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{t('8 recipes, reels with shotlists, a plan and sample results. Everything is labelled “Demo” and can be removed in one click.')}</p>
            </div>
          </button>
          <button disabled={busy} onClick={() => finish(false)} className="rounded-[16px] border border-line bg-white p-4 text-left transition-all hover:border-ink hover:shadow-[var(--shadow-lift)]">
            <div className="flex h-32 items-center justify-center rounded-xl bg-paper-2"><Database className="size-8 text-faint" /></div>
            <div className="pt-4">
              <div className="font-meta text-[14px] font-bold">{t('Start with a clean studio')}</div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{t('Empty workspace — add your own recipes, footage and plans. You can load demo content later in Settings.')}</p>
            </div>
          </button>
        </div>
      ),
    },
  ]

  const last = steps.length - 1
  const cur = steps[step]
  return (
    <div className="grain relative flex min-h-screen flex-col bg-paper">
      <header className="flex items-center justify-between px-6 py-5 md:px-10">
        <Logo />
        {step < last && (
          <button onClick={() => setStep(last)} className="font-meta text-[12.5px] font-semibold text-muted hover:text-ink">
            {t('Skip setup')}</button>
        )}
      </header>
      <div className="mx-auto flex w-full max-w-[720px] flex-1 flex-col px-6 pb-10 md:px-10">
        <div className="mb-10 flex gap-1.5" aria-label={t('Step {current} of {total}', { current: step + 1, total: steps.length })}>
          {steps.map((_, i) => <span key={i} className={cn('h-1 flex-1 rounded-full transition-colors duration-500', i <= step ? 'bg-ink' : 'bg-line')} />)}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="flex-1">
            <div className="eyebrow mb-3">{cur.eyebrow}</div>
            <h1 className="display mb-8 text-[44px] leading-[1.02] text-ink md:text-[56px]">{cur.title}</h1>
            {cur.body}
          </motion.div>
        </AnimatePresence>
        {step < last && (
          <div className="mt-10 flex items-center justify-between">
            <Button variant="ghost" icon={<ArrowLeft />} onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>{t('Back')}</Button>
            <div className="flex gap-2">
              {step > 0 && <Button variant="ghost" onClick={() => setStep((s) => s + 1)}>{t('Skip')}</Button>}
              <Button variant="primary" iconRight={<ArrowRight />} onClick={() => setStep((s) => s + 1)}>{step === 0 ? t('Let’s begin') : t('Continue')}</Button>
            </div>
          </div>
        )}
        {step === last && (
          <div className="mt-8">
            <Button variant="ghost" icon={<ArrowLeft />} onClick={() => setStep(last - 1)}>{t('Back')}</Button>
          </div>
        )}
      </div>
    </div>
  )
}
