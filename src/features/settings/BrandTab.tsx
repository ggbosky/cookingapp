import { useState } from 'react'
import { ImagePlus, Plus, Sparkles, X } from 'lucide-react'
import { Button, ChipInput, Field, IconButton, Input, Section, Segmented, Select, Slider, Switch, Textarea } from '@/components/ui'
import { AssetImage } from '@/components/shared/media'
import { MediaPicker } from '@/components/shared/pickers'
import { saveSettings, useSettings } from '@/data/store'
import type { BrandKit } from '@/data/schema'
import { analyzeWritingStyle } from '@/lib/writing'
import { toast } from '@/stores/ui'
import { useAutosaveSettings } from './useAutosave'
import { SaveState } from './Settings'
import { t, tn } from '@/i18n'

const FONTS = ['EB Garamond Variable', 'Cormorant Garamond', 'DM Sans', 'Manrope', 'Georgia', 'Helvetica', 'Times New Roman']
const TONES: BrandKit['captionTone'][] = ['warm', 'playful', 'elegant', 'minimal', 'educational']

export function BrandTab() {
  const { value: b, patch, status } = useAutosaveSettings('brand')
  const [pick, setPick] = useState<'logo' | 'refs' | null>(null)
  const cs = b.coverStyle
  return (
    <div className="max-w-[860px] space-y-10">
      <div className="flex justify-end"><SaveState status={status} /></div>
      <Section title={t('Colours')}>
        <div className="flex flex-wrap gap-3">
          {b.colors.map((c, i) => (
            <div key={i} className="flex items-center gap-2 rounded-xl border border-line bg-white p-2 pr-1">
              <label className="relative size-9 cursor-pointer overflow-hidden rounded-lg border border-line" style={{ background: c.hex }}><input type="color" className="absolute inset-0 opacity-0" value={c.hex} onChange={(e) => patch({ colors: b.colors.map((x, j) => (j === i ? { ...x, hex: e.target.value.toUpperCase() } : x)) })} aria-label={t('Colour {name}', { name: c.name })} /></label>
              <div><Input className="!h-7 w-28 text-[12.5px]" value={c.name} onChange={(e) => patch({ colors: b.colors.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} aria-label={t('Colour name')} /><div className="pl-1 font-meta text-[10.5px] text-muted">{c.hex}</div></div>
              <IconButton size="xs" label={t('Remove colour')} onClick={() => patch({ colors: b.colors.filter((_, j) => j !== i) })}><X /></IconButton>
            </div>
          ))}
          <Button icon={<Plus />} onClick={() => patch({ colors: [...b.colors, { name: t('New'), hex: '#B0705A' }] })} disabled={b.colors.length >= 10}>{t('Colour')}</Button>
        </div>
      </Section>
      <Section title={t('Type & logo')}>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label={t('Heading font')}><Select value={b.headingFont} onChange={(e) => patch({ headingFont: e.target.value })} options={FONTS.map((f) => ({ value: f, label: f }))} /></Field>
          <Field label={t('Body font')}><Select value={b.bodyFont} onChange={(e) => patch({ bodyFont: e.target.value })} options={FONTS.map((f) => ({ value: f, label: f }))} /></Field>
          <Field label={t('Logo')}>
            <div className="flex items-center gap-2">{b.logoAssetId && <AssetImage assetId={b.logoAssetId} className="size-10 rounded-lg" alt={t('Logo')} />}<Button size="sm" icon={<ImagePlus />} onClick={() => setPick('logo')}>{b.logoAssetId ? t('Change') : t('Choose')}</Button>{b.logoAssetId && <IconButton size="xs" label={t('Remove logo')} onClick={() => patch({ logoAssetId: undefined })}><X /></IconButton>}</div>
          </Field>
        </div>
        <div className="mt-4 flex items-end gap-6 rounded-2xl border border-line p-6" style={{ background: b.colors[0]?.hex }}>
          <div className="text-[40px] leading-none" style={{ fontFamily: b.headingFont, color: b.colors[1]?.hex }}>{t('Pistachio Tiramisu')}</div>
          <div className="text-[13px]" style={{ fontFamily: b.bodyFont, color: b.colors[1]?.hex }}>{t('No-bake, 20 minutes, one dish.')}</div>
        </div>
      </Section>
      <Section title={t('Default cover style')} description={t('Starting point for every new cover in Caption & Cover Studio.')}>
        <div className="grid gap-4 md:grid-cols-[1fr_200px]">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t('Font')}><Select value={cs.font} onChange={(e) => patch({ coverStyle: { ...cs, font: e.target.value } })} options={FONTS.map((f) => ({ value: f, label: f }))} /></Field>
            <Field label={t('Text colour')}><Input type="color" value={cs.textColor} onChange={(e) => patch({ coverStyle: { ...cs, textColor: e.target.value } })} /></Field>
            <Field label={t('Position')}><Segmented value={cs.position} onChange={(v) => patch({ coverStyle: { ...cs, position: v } })} options={[{ value: 'top', label: t('Top') }, { value: 'center', label: t('Centre') }, { value: 'bottom', label: t('Bottom') }]} /></Field>
            <Field label={t('Alignment')}><Segmented value={cs.align} onChange={(v) => patch({ coverStyle: { ...cs, align: v } })} options={[{ value: 'left', label: t('Left') }, { value: 'center', label: t('Centre') }]} /></Field>
            <Slider label={t('Darken photo')} value={Math.round(cs.overlay * 100)} onChange={(v) => patch({ coverStyle: { ...cs, overlay: v / 100 } })} min={0} max={80} format={(v) => `${v}%`} />
            <Switch checked={cs.uppercase} onChange={(v) => patch({ coverStyle: { ...cs, uppercase: v } })} label={t('Uppercase title')} />
          </div>
          <div className="relative aspect-[9/16] overflow-hidden rounded-xl bg-[linear-gradient(160deg,#C9A27E,#6B4A33)]">
            <div className="absolute inset-0" style={{ background: `rgba(0,0,0,${cs.overlay})` }} />
            <div className={`absolute inset-x-4 ${cs.position === 'top' ? 'top-6' : cs.position === 'center' ? 'top-1/2 -translate-y-1/2' : 'bottom-6'}`} style={{ textAlign: cs.align, color: cs.textColor, fontFamily: cs.font, fontSize: 26, lineHeight: 1, textTransform: cs.uppercase ? 'uppercase' : 'none' }}>{t('Pistachio Tiramisu')}</div>
          </div>
        </div>
      </Section>
      <Section title={t('Voice')}>
        <div className="grid gap-4">
          <Field label={t('Caption tone')}><Segmented value={b.captionTone} onChange={(v) => patch({ captionTone: v })} options={TONES.map((tt) => ({ value: tt, label: tt[0].toUpperCase() + tt.slice(1) }))} /></Field>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t('Sign-off')} hint={t('Added to the end of captions.')}><Input value={b.signOff} onChange={(e) => patch({ signOff: e.target.value })} placeholder={t('Save it for the weekend ✦')} /></Field>
            <Field label={t('Default hashtags')}><ChipInput value={b.defaultHashtags} onChange={(v) => patch({ defaultHashtags: v.map((h) => (h.startsWith('#') ? h : '#' + h)) })} placeholder="#foodreels" /></Field>
          </div>
          <Field label={t('Photo & video style')}><Textarea rows={2} value={b.photoStyle} onChange={(e) => patch({ photoStyle: e.target.value })} /></Field>
          <Field label={t('Notes')}><Textarea rows={2} value={b.notes} onChange={(e) => patch({ notes: e.target.value })} placeholder={t('Do\'s and don\'ts, props you always use…')} /></Field>
        </div>
      </Section>
      <Section title={t('Reference images')} actions={<Button size="xs" icon={<Plus />} onClick={() => setPick('refs')}>{t('Add')}</Button>}>
        {b.referenceAssetIds.length === 0 ? <p className="text-[13px] text-muted">{t('Pick photos that capture your look. They show up in Food Styling as a reminder.')}</p> : (
          <div className="grid grid-cols-4 gap-3 md:grid-cols-6">
            {b.referenceAssetIds.map((id) => <div key={id} className="group relative"><AssetImage assetId={id} className="aspect-square rounded-lg" /><button className="absolute top-1 right-1 hidden rounded-full bg-white/90 p-1 group-hover:block" aria-label={t('Remove')} onClick={() => patch({ referenceAssetIds: b.referenceAssetIds.filter((x) => x !== id) })}><X className="size-3" /></button></div>)}
          </div>
        )}
      </Section>
      <WritingStyleSection />
      <MediaPicker open={pick !== null} onClose={() => setPick(null)} multiple={pick === 'refs'} onPick={(a) => { if (pick === 'logo') patch({ logoAssetId: a[0]?.id }); else patch({ referenceAssetIds: [...new Set([...b.referenceAssetIds, ...a.map((x) => x.id)])] }) }} title={pick === 'logo' ? t('Choose logo') : t('Reference images')} />
    </div>
  )
}

function WritingStyleSection() {
  const profile = useSettings('profile')
  const ws = profile.writingStyle
  const [text, setText] = useState(() => ws?.samples.join('\n\n---\n\n') ?? '')
  const analyze = async () => {
    const samples = text.split(/\n\s*---\s*\n/).map((s) => s.trim()).filter(Boolean)
    if (samples.length < 3) return toast.warning(t('Add at least 3 captions'), t('Separate captions with a line containing only ---'))
    await saveSettings('profile', { writingStyle: analyzeWritingStyle(samples) })
    toast.success(t('Writing style analysed'), tn(samples.length, '{n} caption, analysed locally on this device.', '{n} captions, analysed locally on this device.'))
  }
  return (
    <Section title={t('Your writing style')} description={t('Paste 3–20 of your own past captions. They\'re analysed locally (length, emoji, openers, punctuation) and new captions are shaped to match.')}>
      <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('First caption…\n\n---\n\nSecond caption…')} />
      <div className="mt-3 flex items-center gap-2">
        <Button icon={<Sparkles />} onClick={analyze}>{t('Analyse style')}</Button>
        {ws && <Button variant="ghost" onClick={async () => { await saveSettings('profile', { writingStyle: undefined }); setText('') }}>{t('Clear')}</Button>}
        <span className="ml-auto font-meta text-[11px] text-muted">{t('Local analysis · not AI')}</span>
      </div>
      {ws && (
        <div className="mt-4 grid grid-cols-2 gap-4 rounded-xl bg-paper p-4 text-[13px] md:grid-cols-4">
          <div><div className="eyebrow mb-1">{t('Avg length')}</div>{t('{avgLength} chars', { avgLength: ws.avgLength })}</div>
          <div><div className="eyebrow mb-1">{t('Sentence')}</div>{t('{avgSentenceLength} words', { avgSentenceLength: ws.avgSentenceLength })}</div>
          <div><div className="eyebrow mb-1">{t('Emoji')}</div>{t('{emojiPerCaption}/caption {0}', { emojiPerCaption: ws.emojiPerCaption, '0': ws.topEmojis.join(' ') })}</div>
          <div><div className="eyebrow mb-1">{t('Hashtags')}</div>{t('{avgHashtags}/caption', { avgHashtags: ws.avgHashtags })}</div>
          <div><div className="eyebrow mb-1">{t('Exclamations')}</div>{t('{exclamationRate}/caption', { exclamationRate: ws.exclamationRate })}</div>
          <div><div className="eyebrow mb-1">{t('Language')}</div>{ws.language}</div>
          <div className="col-span-2"><div className="eyebrow mb-1">{t('Typical openers')}</div>{ws.commonOpeners.join(' · ') || '—'}</div>
        </div>
      )}
    </Section>
  )
}
