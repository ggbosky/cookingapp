import { useState } from 'react'
import { Copy, Save, Wand2 } from 'lucide-react'
import { Badge, Button, Card, Checkbox, Field, Segmented, Select, Slider, Textarea } from '@/components/ui'
import { SourceBadge } from '@/components/shared/badges'
import { repo, useSettings } from '@/data/store'
import type { Caption, Recipe, ReelProject } from '@/data/schema'
import { buildContext, useAI, type CaptionOptions } from '@/ai'
import { copyText } from '@/lib/utils'
import { toast } from '@/stores/ui'
import { t } from '@/i18n'

export function CaptionPanel({ reel, recipe }: { reel?: ReelProject; recipe?: Recipe }) {
  const ai = useAI()
  const profile = useSettings('profile')
  const brand = useSettings('brand')
  const [opts, setOpts] = useState<CaptionOptions>({ language: profile.contentLanguage, tone: brand.captionTone, length: 'medium', emojiCount: 2, includeIngredients: true, includeMethod: false, hashtagCount: 8, useWritingStyle: !!profile.writingStyle, cta: 'save' })
  const [cap, setCap] = useState<Caption | undefined>(reel?.caption)
  const [text, setText] = useState(reel?.caption?.text ?? '')
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof CaptionOptions>(k: K, v: CaptionOptions[K]) => setOpts((o) => ({ ...o, [k]: v }))

  const gen = async () => {
    if (!recipe) return toast.error(t('Link a recipe first'), t('Captions are written from the recipe.'))
    setBusy(true)
    try {
      const res = await ai.generateCaption(recipe, opts, await buildContext(), reel)
      const c: Caption = { ...res, meta: ai.meta() }
      setCap(c)
      setText(c.text)
    } catch (e) {
      toast.error(t('Caption failed'), e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  const save = async () => {
    if (!reel) return
    const c: Caption = { ...(cap ?? { short: text.split('\n')[0], hashtags: text.match(/#[\p{L}\d_]+/gu) ?? [], language: opts.language, tone: opts.tone }), text }
    await repo.update('reels', reel.id, { caption: c })
    toast.success(t('Caption saved to the reel'))
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
      <Card className="h-fit space-y-4">
        <Field label={t('Language')}><Segmented value={opts.language} onChange={(v) => set('language', v)} options={[{ value: 'en', label: t('English') }, { value: 'cs', label: t('Čeština') }]} /></Field>
        <Field label={t('Tone')}><Select value={opts.tone} onChange={(e) => set('tone', e.target.value as CaptionOptions['tone'])} options={['warm', 'playful', 'elegant', 'minimal', 'educational'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} /></Field>
        <Field label={t('Length')}><Segmented value={opts.length} onChange={(v) => set('length', v)} options={[{ value: 'short', label: t('Short') }, { value: 'medium', label: t('Medium') }, { value: 'long', label: t('Long') }]} /></Field>
        <Field label={t('Call to action')}><Select value={opts.cta} onChange={(e) => set('cta', e.target.value as CaptionOptions['cta'])} options={[{ value: 'save', label: t('Save for later') }, { value: 'comment', label: t('Comment keyword') }, { value: 'share', label: t('Share') }, { value: 'follow', label: t('Follow') }, { value: 'link', label: t('Link in bio') }]} /></Field>
        <Slider label={t('Emoji')} value={opts.emojiCount} onChange={(v) => set('emojiCount', v)} min={0} max={6} />
        <Slider label={t('Hashtags')} value={opts.hashtagCount} onChange={(v) => set('hashtagCount', v)} min={0} max={20} />
        <div className="space-y-2">
          <Checkbox checked={opts.includeIngredients} onChange={(v) => set('includeIngredients', v)} label={t('Include ingredient list')} />
          <Checkbox checked={opts.includeMethod} onChange={(v) => set('includeMethod', v)} label={t('Include short method')} />
          <Checkbox checked={opts.useWritingStyle} onChange={(v) => set('useWritingStyle', v)} disabled={!profile.writingStyle} label={profile.writingStyle ? t('Match my writing style') : t('Writing style (add samples in Settings)')} />
        </div>
        <Button variant="primary" className="w-full" icon={<Wand2 />} loading={busy} onClick={gen}>{cap ? t('Write another') : t('Write caption')}</Button>
      </Card>
      <div className="min-w-0">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2"><span className="eyebrow">{t('Caption')}</span>{cap?.meta && <SourceBadge meta={cap.meta} />}</div>
          <span className="num font-meta text-[11.5px] text-muted">{text.length} / 2200</span>
        </div>
        <Textarea rows={16} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Generate a caption or write your own…')} className="text-[14px] leading-relaxed" />
        {text.length > 2200 && <p className="mt-1 text-[12px] text-rose">{t('Instagram captions are limited to 2,200 characters.')}</p>}
        {cap?.short && <div className="mt-3 text-[12.5px] text-muted"><Badge tone="outline" className="mr-2">{t('Short version')}</Badge>{cap.short}</div>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button icon={<Copy />} disabled={!text} onClick={async () => { await copyText(text); toast.success(t('Caption copied')) }}>{t('Copy')}</Button>
          {reel && <Button variant="accent" icon={<Save />} disabled={!text} onClick={save}>{t('Save to reel')}</Button>}
        </div>
      </div>
    </div>
  )
}
