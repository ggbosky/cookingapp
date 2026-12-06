import { useEffect, useRef, useState } from 'react'
import { Download, ImagePlus, Save } from 'lucide-react'
import { Button, Card, Field, Input, Segmented, Select, Slider, Checkbox, Badge } from '@/components/ui'
import { MediaPicker } from '@/components/shared/pickers'
import { useAssetUrl } from '@/components/shared/media'
import { repo, useSettings } from '@/data/store'
import type { CoverConfig, ReelProject } from '@/data/schema'
import { saveGeneratedBlob } from '@/services/media'
import { downloadBlob, safeFilename } from '@/lib/utils'
import { toast } from '@/stores/ui'
import { t } from '@/i18n'

const FONTS = ['EB Garamond Variable', 'Cormorant Garamond', 'DM Sans Variable', 'Manrope Variable', 'Georgia', 'Helvetica']
const W = 1080
const H = 1920

export function defaultCover(reel: ReelProject | undefined, brand: ReturnType<typeof useSettings<'brand'>>, sourceAssetId?: string): CoverConfig {
  return { sourceAssetId, zoom: 1, offsetX: 0, offsetY: 0, text: reel?.title ?? '', subtext: '', font: brand.coverStyle.font, textColor: brand.coverStyle.textColor, position: brand.coverStyle.position, align: brand.coverStyle.align, overlay: brand.coverStyle.overlay, uppercase: brand.coverStyle.uppercase, size: 110 }
}

async function loadImage(url: string) {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = url
  await img.decode()
  return img
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const tt = line ? line + ' ' + w : w
    if (ctx.measureText(tt).width > maxW && line) { lines.push(line); line = w } else line = tt
  }
  if (line) lines.push(line)
  return lines
}

export async function renderCover(c: CoverConfig, url: string | undefined, handle: string): Promise<HTMLCanvasElement> {
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = '#EFEBE3'
  ctx.fillRect(0, 0, W, H)
  if (url) {
    const img = await loadImage(url)
    const scale = Math.max(W / img.width, H / img.height) * c.zoom
    const dw = img.width * scale
    const dh = img.height * scale
    const x = (W - dw) / 2 + (c.offsetX / 100) * (dw - W) / 2
    const y = (H - dh) / 2 + (c.offsetY / 100) * (dh - H) / 2
    ctx.drawImage(img, x, y, dw, dh)
  }
  if (c.overlay > 0) {
    const g = c.position === 'top' ? ctx.createLinearGradient(0, 0, 0, H * 0.6) : c.position === 'bottom' ? ctx.createLinearGradient(0, H, 0, H * 0.4) : null
    if (g) {
      g.addColorStop(0, `rgba(0,0,0,${c.overlay})`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
    } else ctx.fillStyle = `rgba(0,0,0,${c.overlay * 0.7})`
    ctx.fillRect(0, 0, W, H)
  }
  await document.fonts.load(`500 ${c.size}px "${c.font}"`).catch(() => {})
  const text = c.uppercase ? c.text.toUpperCase() : c.text
  ctx.fillStyle = c.textColor
  ctx.textAlign = c.align === 'center' ? 'center' : 'left'
  ctx.font = `500 ${c.size}px "${c.font}", serif`
  const pad = 90
  const lines = wrap(ctx, text, W - pad * 2)
  const lh = c.size * 1.05
  const subSize = Math.round(c.size * 0.32)
  const blockH = lines.length * lh + (c.subtext ? subSize * 1.8 : 0)
  // keep text inside the Instagram 4:5 / 1:1 grid crop (centre 1080×1350)
  const safeTop = (H - 1350) / 2 + 80
  const safeBottom = H - (H - 1350) / 2 - 80
  let y = c.position === 'top' ? safeTop + c.size : c.position === 'center' ? H / 2 - blockH / 2 + c.size * 0.8 : safeBottom - blockH + c.size * 0.8
  const x = c.align === 'center' ? W / 2 : pad
  ctx.shadowColor = 'rgba(0,0,0,0.25)'
  ctx.shadowBlur = 18
  for (const l of lines) { ctx.fillText(l, x, y); y += lh }
  if (c.subtext) {
    ctx.font = `600 ${subSize}px "Manrope Variable", sans-serif`
    ctx.fillText(c.uppercase ? c.subtext.toUpperCase() : c.subtext, x, y + subSize * 0.6)
  }
  if (handle) {
    ctx.shadowBlur = 8
    ctx.font = `600 30px "Manrope Variable", sans-serif`
    ctx.textAlign = 'center'
    ctx.fillText('@' + handle.replace(/^@/, ''), W / 2, H - 120)
  }
  return cv
}

export function CoverCreator({ reel, defaultAssetId }: { reel?: ReelProject; defaultAssetId?: string }) {
  const brand = useSettings('brand')
  const profile = useSettings('profile')
  const [c, setC] = useState<CoverConfig>(() => reel?.cover ?? defaultCover(reel, brand, defaultAssetId))
  const [pick, setPick] = useState(false)
  const [preview, setPreview] = useState<string>()
  const [mode, setMode] = useState<'reel' | 'grid'>('reel')
  const [handle, setHandle] = useState(true)
  const [busy, setBusy] = useState(false)
  const url = useAssetUrl(c.sourceAssetId)
  const timer = useRef<number | undefined>(undefined)
  const set = <K extends keyof CoverConfig>(k: K, v: CoverConfig[K]) => setC((x) => ({ ...x, [k]: v }))

  useEffect(() => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(async () => {
      try {
        const cv = await renderCover(c, url, handle ? profile.instagram : '')
        setPreview(cv.toDataURL('image/jpeg', 0.7))
      } catch {
        setPreview(undefined)
      }
    }, 120)
    return () => window.clearTimeout(timer.current)
  }, [c, url, handle, profile.instagram])

  const exportBlob = async () => {
    const cv = await renderCover(c, url, handle ? profile.instagram : '')
    return new Promise<Blob>((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error(t('Export failed')))), 'image/jpeg', 0.92))
  }

  const download = async () => {
    try {
      downloadBlob(await exportBlob(), `${safeFilename(c.text || reel?.title || 'cover')}-cover.jpg`)
    } catch (e) {
      toast.error(t('Export failed'), e instanceof Error ? e.message : String(e))
    }
  }
  const saveToReel = async () => {
    if (!reel) return
    setBusy(true)
    try {
      const blob = await exportBlob()
      const asset = await saveGeneratedBlob(blob, `${safeFilename(reel.title)}-cover.jpg`, { category: 'cover', reelId: reel.id, recipeId: reel.recipeId })
      await repo.update('reels', reel.id, { cover: c, coverAssetId: asset.id })
      toast.success(t('Cover saved'), t('Stored in Media Library and set as the reel cover.'))
    } catch (e) {
      toast.error(t('Could not save cover'), e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col items-center">
        <Segmented className="mb-4" value={mode} onChange={setMode} options={[{ value: 'reel', label: t('Reel 9:16') }, { value: 'grid', label: t('Profile grid preview') }]} />
        {mode === 'reel' ? (
          <div className="relative aspect-[9/16] w-[320px] overflow-hidden rounded-[22px] bg-paper-2 shadow-[var(--shadow-lift)]">
            {preview && <img src={preview} alt={t('Cover preview')} className="size-full" />}
            <div className="pointer-events-none absolute inset-x-0 top-[14.8%] bottom-[14.8%] border-y border-dashed border-white/50" title={t('Grid crop area')} />
          </div>
        ) : (
          <div className="w-[360px] rounded-[18px] bg-white p-3 shadow-[var(--shadow-soft)]">
            <div className="mb-3 flex items-center gap-2 px-1"><span className="size-8 rounded-full bg-sage-light" /><span className="text-[13px] font-semibold">@{profile.instagram || t('yourhandle')}</span></div>
            <div className="grid grid-cols-3 gap-0.5">
              {Array.from({ length: 9 }).map((_, i) => i === 0 && preview ? <div key={i} className="aspect-[4/5] overflow-hidden"><img src={preview} className="size-full object-cover" alt="" /></div> : <div key={i} className="aspect-[4/5] bg-paper-2" />)}
            </div>
            <p className="mt-2 text-center font-meta text-[11px] text-muted">{t('How the cover crops on your profile grid (4:5).')}</p>
          </div>
        )}
        <p className="mt-3 max-w-[320px] text-center font-meta text-[11px] text-muted">{t('Exports at 1080 × 1920 px. Dashed lines mark the area visible on your profile grid.')}</p>
      </div>
      <Card className="h-fit space-y-4">
        <Field label={t('Photo')}>
          <div className="flex gap-2"><Button icon={<ImagePlus />} onClick={() => setPick(true)}>{c.sourceAssetId ? t('Change photo') : t('Choose photo')}</Button>{!c.sourceAssetId && <Badge tone="honey">{t('No photo yet')}</Badge>}</div>
        </Field>
        <Slider label={t('Zoom')} value={c.zoom} onChange={(v) => set('zoom', v)} min={1} max={2.5} step={0.05} format={(v) => `${v.toFixed(2)}×`} />
        <Slider label={t('Horizontal')} value={c.offsetX} onChange={(v) => set('offsetX', v)} min={-100} max={100} />
        <Slider label={t('Vertical')} value={c.offsetY} onChange={(v) => set('offsetY', v)} min={-100} max={100} />
        <Field label={t('Headline')}><Input value={c.text} onChange={(e) => set('text', e.target.value)} maxLength={60} /></Field>
        <Field label={t('Subline')}><Input value={c.subtext} onChange={(e) => set('subtext', e.target.value)} placeholder={t('e.g. 15 minutes · no bake')} maxLength={60} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('Font')}><Select value={c.font} onChange={(e) => set('font', e.target.value)} options={FONTS} /></Field>
          <Field label={t('Text colour')}><div className="flex items-center gap-2"><input type="color" value={c.textColor} onChange={(e) => set('textColor', e.target.value)} className="h-9 w-12 cursor-pointer rounded-lg border border-line" aria-label={t('Text colour')} />{brand.colors.slice(0, 4).map((b) => <button key={b.hex} title={b.name} className="size-6 rounded-full border border-line" style={{ background: b.hex }} onClick={() => set('textColor', b.hex)} />)}</div></Field>
        </div>
        <Slider label={t('Text size')} value={c.size} onChange={(v) => set('size', v)} min={60} max={180} />
        <Field label={t('Position')}><Segmented value={c.position} onChange={(v) => set('position', v)} options={[{ value: 'top', label: t('Top') }, { value: 'center', label: t('Centre') }, { value: 'bottom', label: t('Bottom') }]} /></Field>
        <Field label={t('Alignment')}><Segmented value={c.align} onChange={(v) => set('align', v)} options={[{ value: 'left', label: t('Left') }, { value: 'center', label: t('Centre') }]} /></Field>
        <Slider label={t('Shade')} value={c.overlay} onChange={(v) => set('overlay', v)} min={0} max={0.8} step={0.05} format={(v) => `${Math.round(v * 100)}%`} />
        <Checkbox checked={c.uppercase} onChange={(v) => set('uppercase', v)} label={t('Uppercase')} />
        <Checkbox checked={handle} onChange={setHandle} label={t('Show @handle')} />
        <div className="flex gap-2 border-t border-line pt-4">
          <Button icon={<Download />} onClick={download}>{t('Download JPG')}</Button>
          {reel && <Button variant="primary" icon={<Save />} loading={busy} onClick={saveToReel}>{t('Save to reel')}</Button>}
        </div>
      </Card>
      <MediaPicker open={pick} onClose={() => setPick(false)} kind="image" uploadCategory="photo" defaults={reel ? { reelId: reel.id, recipeId: reel.recipeId } : undefined} onPick={([a]) => a && set('sourceAssetId', a.id)} title={t('Cover photo')} />
    </div>
  )
}
