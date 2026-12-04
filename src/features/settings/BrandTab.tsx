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

const FONTS = ['Cormorant Garamond', 'DM Sans', 'Manrope', 'Georgia', 'Helvetica', 'Times New Roman']
const TONES: BrandKit['captionTone'][] = ['warm', 'playful', 'elegant', 'minimal', 'educational']

export function BrandTab() {
  const { value: b, patch, status } = useAutosaveSettings('brand')
  const [pick, setPick] = useState<'logo' | 'refs' | null>(null)
  const cs = b.coverStyle
  return (
    <div className="max-w-[860px] space-y-10">
      <div className="flex justify-end"><SaveState status={status} /></div>
      <Section title="Colours">
        <div className="flex flex-wrap gap-3">
          {b.colors.map((c, i) => (
            <div key={i} className="flex items-center gap-2 rounded-xl border border-line bg-white p-2 pr-1">
              <label className="relative size-9 cursor-pointer overflow-hidden rounded-lg border border-line" style={{ background: c.hex }}><input type="color" className="absolute inset-0 opacity-0" value={c.hex} onChange={(e) => patch({ colors: b.colors.map((x, j) => (j === i ? { ...x, hex: e.target.value.toUpperCase() } : x)) })} aria-label={`Colour ${c.name}`} /></label>
              <div><Input className="!h-7 w-28 text-[12.5px]" value={c.name} onChange={(e) => patch({ colors: b.colors.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} aria-label="Colour name" /><div className="pl-1 font-meta text-[10.5px] text-muted">{c.hex}</div></div>
              <IconButton size="xs" label="Remove colour" onClick={() => patch({ colors: b.colors.filter((_, j) => j !== i) })}><X /></IconButton>
            </div>
          ))}
          <Button icon={<Plus />} onClick={() => patch({ colors: [...b.colors, { name: 'New', hex: '#B0705A' }] })} disabled={b.colors.length >= 10}>Colour</Button>
        </div>
      </Section>
      <Section title="Type & logo">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Heading font"><Select value={b.headingFont} onChange={(e) => patch({ headingFont: e.target.value })} options={FONTS.map((f) => ({ value: f, label: f }))} /></Field>
          <Field label="Body font"><Select value={b.bodyFont} onChange={(e) => patch({ bodyFont: e.target.value })} options={FONTS.map((f) => ({ value: f, label: f }))} /></Field>
          <Field label="Logo">
            <div className="flex items-center gap-2">{b.logoAssetId && <AssetImage assetId={b.logoAssetId} className="size-10 rounded-lg" alt="Logo" />}<Button size="sm" icon={<ImagePlus />} onClick={() => setPick('logo')}>{b.logoAssetId ? 'Change' : 'Choose'}</Button>{b.logoAssetId && <IconButton size="xs" label="Remove logo" onClick={() => patch({ logoAssetId: undefined })}><X /></IconButton>}</div>
          </Field>
        </div>
        <div className="mt-4 flex items-end gap-6 rounded-2xl border border-line p-6" style={{ background: b.colors[0]?.hex }}>
          <div className="text-[40px] leading-none" style={{ fontFamily: b.headingFont, color: b.colors[1]?.hex }}>Pistachio Tiramisu</div>
          <div className="text-[13px]" style={{ fontFamily: b.bodyFont, color: b.colors[1]?.hex }}>No-bake, 20 minutes, one dish.</div>
        </div>
      </Section>
      <Section title="Default cover style" description="Starting point for every new cover in Caption & Cover Studio.">
        <div className="grid gap-4 md:grid-cols-[1fr_200px]">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Font"><Select value={cs.font} onChange={(e) => patch({ coverStyle: { ...cs, font: e.target.value } })} options={FONTS.map((f) => ({ value: f, label: f }))} /></Field>
            <Field label="Text colour"><Input type="color" value={cs.textColor} onChange={(e) => patch({ coverStyle: { ...cs, textColor: e.target.value } })} /></Field>
            <Field label="Position"><Segmented value={cs.position} onChange={(v) => patch({ coverStyle: { ...cs, position: v } })} options={[{ value: 'top', label: 'Top' }, { value: 'center', label: 'Centre' }, { value: 'bottom', label: 'Bottom' }]} /></Field>
            <Field label="Alignment"><Segmented value={cs.align} onChange={(v) => patch({ coverStyle: { ...cs, align: v } })} options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Centre' }]} /></Field>
            <Slider label="Darken photo" value={Math.round(cs.overlay * 100)} onChange={(v) => patch({ coverStyle: { ...cs, overlay: v / 100 } })} min={0} max={80} format={(v) => `${v}%`} />
            <Switch checked={cs.uppercase} onChange={(v) => patch({ coverStyle: { ...cs, uppercase: v } })} label="Uppercase title" />
          </div>
          <div className="relative aspect-[9/16] overflow-hidden rounded-xl bg-[linear-gradient(160deg,#C9A27E,#6B4A33)]">
            <div className="absolute inset-0" style={{ background: `rgba(0,0,0,${cs.overlay})` }} />
            <div className={`absolute inset-x-4 ${cs.position === 'top' ? 'top-6' : cs.position === 'center' ? 'top-1/2 -translate-y-1/2' : 'bottom-6'}`} style={{ textAlign: cs.align, color: cs.textColor, fontFamily: cs.font, fontSize: 26, lineHeight: 1, textTransform: cs.uppercase ? 'uppercase' : 'none' }}>Pistachio Tiramisu</div>
          </div>
        </div>
      </Section>
      <Section title="Voice">
        <div className="grid gap-4">
          <Field label="Caption tone"><Segmented value={b.captionTone} onChange={(v) => patch({ captionTone: v })} options={TONES.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }))} /></Field>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Sign-off" hint="Added to the end of captions."><Input value={b.signOff} onChange={(e) => patch({ signOff: e.target.value })} placeholder="Save it for the weekend ✦" /></Field>
            <Field label="Default hashtags"><ChipInput value={b.defaultHashtags} onChange={(v) => patch({ defaultHashtags: v.map((h) => (h.startsWith('#') ? h : '#' + h)) })} placeholder="#foodreels" /></Field>
          </div>
          <Field label="Photo & video style"><Textarea rows={2} value={b.photoStyle} onChange={(e) => patch({ photoStyle: e.target.value })} /></Field>
          <Field label="Notes"><Textarea rows={2} value={b.notes} onChange={(e) => patch({ notes: e.target.value })} placeholder="Do's and don'ts, props you always use…" /></Field>
        </div>
      </Section>
      <Section title="Reference images" actions={<Button size="xs" icon={<Plus />} onClick={() => setPick('refs')}>Add</Button>}>
        {b.referenceAssetIds.length === 0 ? <p className="text-[13px] text-muted">Pick photos that capture your look. They show up in Food Styling as a reminder.</p> : (
          <div className="grid grid-cols-4 gap-3 md:grid-cols-6">
            {b.referenceAssetIds.map((id) => <div key={id} className="group relative"><AssetImage assetId={id} className="aspect-square rounded-lg" /><button className="absolute top-1 right-1 hidden rounded-full bg-white/90 p-1 group-hover:block" aria-label="Remove" onClick={() => patch({ referenceAssetIds: b.referenceAssetIds.filter((x) => x !== id) })}><X className="size-3" /></button></div>)}
          </div>
        )}
      </Section>
      <WritingStyleSection />
      <MediaPicker open={pick !== null} onClose={() => setPick(null)} multiple={pick === 'refs'} onPick={(a) => { if (pick === 'logo') patch({ logoAssetId: a[0]?.id }); else patch({ referenceAssetIds: [...new Set([...b.referenceAssetIds, ...a.map((x) => x.id)])] }) }} title={pick === 'logo' ? 'Choose logo' : 'Reference images'} />
    </div>
  )
}

function WritingStyleSection() {
  const profile = useSettings('profile')
  const ws = profile.writingStyle
  const [text, setText] = useState(() => ws?.samples.join('\n\n---\n\n') ?? '')
  const analyze = async () => {
    const samples = text.split(/\n\s*---\s*\n/).map((s) => s.trim()).filter(Boolean)
    if (samples.length < 3) return toast.warning('Add at least 3 captions', 'Separate captions with a line containing only ---')
    await saveSettings('profile', { writingStyle: analyzeWritingStyle(samples) })
    toast.success('Writing style analysed', `${samples.length} captions, analysed locally on this device.`)
  }
  return (
    <Section title="Your writing style" description="Paste 3–20 of your own past captions. They're analysed locally (length, emoji, openers, punctuation) and new captions are shaped to match.">
      <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'First caption…\n\n---\n\nSecond caption…'} />
      <div className="mt-3 flex items-center gap-2">
        <Button icon={<Sparkles />} onClick={analyze}>Analyse style</Button>
        {ws && <Button variant="ghost" onClick={async () => { await saveSettings('profile', { writingStyle: undefined }); setText('') }}>Clear</Button>}
        <span className="ml-auto font-meta text-[11px] text-muted">Local analysis · not AI</span>
      </div>
      {ws && (
        <div className="mt-4 grid grid-cols-2 gap-4 rounded-xl bg-paper p-4 text-[13px] md:grid-cols-4">
          <div><div className="eyebrow mb-1">Avg length</div>{ws.avgLength} chars</div>
          <div><div className="eyebrow mb-1">Sentence</div>{ws.avgSentenceLength} words</div>
          <div><div className="eyebrow mb-1">Emoji</div>{ws.emojiPerCaption}/caption {ws.topEmojis.join(' ')}</div>
          <div><div className="eyebrow mb-1">Hashtags</div>{ws.avgHashtags}/caption</div>
          <div><div className="eyebrow mb-1">Exclamations</div>{ws.exclamationRate}/caption</div>
          <div><div className="eyebrow mb-1">Language</div>{ws.language}</div>
          <div className="col-span-2"><div className="eyebrow mb-1">Typical openers</div>{ws.commonOpeners.join(' · ') || '—'}</div>
        </div>
      )}
    </Section>
  )
}
