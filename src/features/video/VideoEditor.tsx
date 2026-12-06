import { dndAccessibility } from '@/components/shared/dnd'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, horizontalListSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowLeft, Download, Film, Plus, Play, Square, Trash2, Type, Volume2, VolumeX, Wand2, Sparkles, Upload, Check } from 'lucide-react'
import { Badge, Button, Card, Checkbox, EmptyState, Field, IconButton, Input, Modal, PageContainer, Progress, Segmented, Select, Slider, Textarea } from '@/components/ui'
import { AssetImage, FileDrop } from '@/components/shared/media'
import { PreparedBadge } from '@/components/shared/badges'
import { MediaPicker } from '@/components/shared/pickers'
import { repo, useRow, useTable } from '@/data/store'
import type { EditProject, MediaAsset, ReelProject, TextLayer, TimelineClip } from '@/data/schema'
import { sortFinal } from '@/lib/filming'
import { bytes, cn, downloadBlob, duration, safeFilename, uid } from '@/lib/utils'
import { ACCEPTED_MEDIA, importFiles, saveGeneratedBlob } from '@/services/media'
import { toast } from '@/stores/ui'
import { clipLength, exportVideo, OUT_H, OUT_W, pickMimeType, playTimeline, timelineLength, type PlayHandle } from './engine'
import { t, tn, tr } from '@/i18n'

export default function VideoEditor() {
  const { id } = useParams()
  const reel = useRow('reels', id)
  if (reel === undefined) return <PageContainer><div className="h-96 animate-pulse rounded-2xl bg-paper-2" /></PageContainer>
  if (reel === null) return <PageContainer><EmptyState title={t('Project not found')} action={<Link to="/video"><Button>{t('Video Studio')}</Button></Link>} /></PageContainer>
  return <Editor reel={reel} key={reel.id} />
}

const emptyEdit = (reel: ReelProject): EditProject => ({ clips: [], texts: [], fps: 30, targetLengthSec: reel.settings.targetLengthSec })

function Editor({ reel }: { reel: ReelProject }) {
  const media = useTable('media')
  const shots = useTable('shots').filter((s) => s.reelId === reel.id)
  const bin = media.filter((m) => m.reelId === reel.id && (m.kind === 'video' || m.kind === 'image') && m.category !== 'final' && m.category !== 'cover')
  const [edit, setEdit] = useState<EditProject>(() => reel.edit ?? emptyEdit(reel))
  const [sel, setSel] = useState<string | null>(null)
  const [selText, setSelText] = useState<string | null>(null)
  const [pick, setPick] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [progress, setProgress] = useState(0)
  const [importing, setImporting] = useState<string | null>(null)
  const [result, setResult] = useState<{ asset: MediaAsset; blob: Blob } | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const handle = useRef<PlayHandle | null>(null)
  const cancel = useRef({ cancelled: false })
  const fmt = useMemo(() => pickMimeType(), [])
  const total = timelineLength(edit)

  // autosave
  useEffect(() => {
    const tt = setTimeout(() => repo.update('reels', reel.id, { edit }).catch(() => {}), 600)
    return () => clearTimeout(tt)
  }, [edit, reel.id])
  useEffect(() => () => handle.current?.stop(), [])

  const assetOf = (c: TimelineClip) => media.find((m) => m.id === c.assetId)
  const set = (p: Partial<EditProject>) => setEdit((e) => ({ ...e, ...p }))
  const updClip = (cid: string, p: Partial<TimelineClip>) => set({ clips: edit.clips.map((c) => (c.id === cid ? { ...c, ...p } : c)) })
  const updText = (tid: string, p: Partial<TextLayer>) => set({ texts: edit.texts.map((tt) => (tt.id === tid ? { ...tt, ...p } : tt)) })
  const addClips = (assets: MediaAsset[]) => set({ clips: [...edit.clips, ...assets.map((a) => ({ id: uid('clp'), assetId: a.id, inSec: 0, outSec: a.kind === 'image' ? 2 : Math.min(a.durationSec ?? 3, 4), speed: 1, muted: false }))] })

  const autoAssemble = () => {
    const ordered = sortFinal(shots).filter((s) => s.status !== 'skipped')
    const clips: TimelineClip[] = []
    for (const s of ordered) {
      const m = bin.filter((x) => x.shotId === s.id && x.status !== 'unusable').sort((a, b) => Number(b.favorite) - Number(a.favorite) || Number(b.status === 'selected') - Number(a.status === 'selected'))[0]
      if (!m) continue
      const want = s.durationSec * (s.fps >= 60 ? 0.5 : 1)
      const d = m.durationSec ?? s.durationSec
      const inSec = m.kind === 'video' ? Math.max(0, Math.min(d - want, d * 0.25)) : 0
      clips.push({ id: uid('clp'), assetId: m.id, inSec, outSec: m.kind === 'video' ? Math.min(d, inSec + want) : s.durationSec, speed: s.fps >= 60 ? 0.5 : 1, muted: false })
    }
    if (!clips.length) return toast.warning(t('Nothing to assemble'), t('Link clips to shots in the Footage tab first (each clip → “Link to shot”).'))
    const texts: TextLayer[] = reel.storyboard.filter((sc) => sc.onScreenText).slice(0, 3).map((sc) => {
      const at = reel.storyboard.slice(0, reel.storyboard.indexOf(sc)).reduce((a, x) => a + x.durationSec, 0)
      return { id: uid('txt'), text: sc.onScreenText, startSec: Math.min(at, 0.1 + at), endSec: at + sc.durationSec, position: 'center', size: 78, color: '#FFFFFF', background: false }
    })
    setEdit({ ...edit, clips, texts: edit.texts.length ? edit.texts : texts })
    toast.success(tn(clips.length, 'Assembled {n} clip from the shotlist', 'Assembled {n} clips from the shotlist'), t('Rule-based: one clip per shot in final order. Trim and reorder as needed.'))
  }

  const play = async () => {
    if (playing) { handle.current?.stop(); setPlaying(false); return }
    if (!canvas.current || !edit.clips.length) return
    try {
      setPlaying(true)
      handle.current = await playTimeline(canvas.current, edit, media, { onTime: setTime })
      await handle.current.done
    } catch (e) {
      toast.error(t('Preview failed'), e instanceof Error ? e.message : String(e))
    } finally {
      setPlaying(false)
    }
  }

  const doExport = async () => {
    handle.current?.stop()
    setPlaying(false)
    setExporting(true)
    setProgress(0)
    cancel.current = { cancelled: false }
    try {
      const { blob, ext, mime } = await exportVideo(edit, media, setProgress, cancel.current)
      const asset = await saveGeneratedBlob(new File([blob], `${safeFilename(reel.title)}-final.${ext}`, { type: mime }), `${safeFilename(reel.title)}-final.${ext}`, { category: 'final', reelId: reel.id, recipeId: reel.recipeId })
      setResult({ asset, blob })
      if (reel.status === 'filming' || reel.status === 'editing' || reel.status === 'ready_to_film') await repo.update('reels', reel.id, { status: 'review' })
      toast.success(t('Video exported'), `${OUT_W}×${OUT_H}, ${edit.fps} fps, ${ext.toUpperCase()} — ${t('saved to Media Library.')}`)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (msg !== t('Export cancelled')) toast.error(t('Export failed'), msg)
    } finally {
      setExporting(false)
    }
  }

  const upload = async (files: File[]) => {
    setImporting('…')
    const { ok, errors } = await importFiles(files, { reelId: reel.id, recipeId: reel.recipeId, category: 'raw' }, (d, tt) => setImporting(`${d}/${tt}`))
    setImporting(null)
    errors.forEach((e) => toast.error(t('Import failed'), e))
    if (ok.length) addClips(ok)
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const from = edit.clips.findIndex((c) => c.id === e.active.id)
    const to = edit.clips.findIndex((c) => c.id === e.over!.id)
    set({ clips: arrayMove(edit.clips, from, to) })
  }
  const selected = edit.clips.find((c) => c.id === sel)
  const selAsset = selected && assetOf(selected)
  const selectedText = edit.texts.find((tt) => tt.id === selText)

  return (
    <PageContainer wide>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/video" className="inline-flex items-center gap-1.5 font-meta text-[12.5px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-3.5" />{' '}{t('Video Studio')}</Link>
          <h1 className="display mt-1 text-[38px] leading-tight">{reel.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/reels/${reel.id}`}><Button variant="ghost">{t('Reel project')}</Button></Link>
          <Button icon={<Wand2 />} onClick={autoAssemble} disabled={!shots.length}>{t('Assemble from shotlist')}</Button>
          <Button variant="primary" icon={<Download />} disabled={!edit.clips.length || !fmt} onClick={() => { setResult(null); setExportOpen(true) }}>{t('Export')}</Button>
        </div>
      </div>
      {!fmt && <Card className="mb-5 border-honey/40 bg-honey-light text-[13px]">{t('This browser cannot record video, so export is unavailable here. Editing is saved — open Cookflow in a current Chrome, Edge or Safari to export.')}</Card>}

      <div className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)_320px]">
        {/* Bin */}
        <Card className="h-fit">
          <div className="mb-3 flex items-center justify-between"><span className="eyebrow">{t('Clips · {length}', { length: bin.length })}</span><Button size="xs" icon={<Plus />} onClick={() => setPick(true)}>{t('Library')}</Button></div>
          <FileDrop accept={ACCEPTED_MEDIA} onFiles={upload} className="mb-3" disabled={!!importing}><div className="flex items-center justify-center gap-2 py-3 text-[12px] text-muted"><Upload className="size-3.5" />{importing ? t('Importing {progress}…', { progress: importing }) : t('Drop clips to import')}</div></FileDrop>
          {bin.length === 0 ? <p className="text-[12.5px] text-muted">{t('No footage linked to this reel yet.')}</p> : (
            <div className="grid max-h-[520px] grid-cols-2 gap-2 overflow-y-auto">
              {bin.map((m) => {
                const shot = shots.find((s) => s.id === m.shotId)
                const used = edit.clips.some((c) => c.assetId === m.id)
                return (
                  <button key={m.id} onClick={() => addClips([m])} className="group relative overflow-hidden rounded-lg text-left" title={t('Add “{name}” to the timeline', { name: m.name })}>
                    <AssetImage asset={m} preferThumb className="aspect-[3/4]" />
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-1.5 font-meta text-[10px] text-white">{shot ? shot.title : m.name}{m.durationSec ? ` · ${duration(m.durationSec)}` : ''}</span>
                    {used && <Check className="absolute top-1.5 right-1.5 size-4 rounded-full bg-sage p-0.5 text-white" />}
                    <Plus className="absolute top-1.5 left-1.5 size-5 rounded-full bg-white/90 p-1 opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                )
              })}
            </div>
          )}
        </Card>

        {/* Preview */}
        <div className="flex flex-col items-center">
          <div className="relative aspect-[9/16] w-full max-w-[330px] overflow-hidden rounded-[22px] bg-ink shadow-[var(--shadow-lift)]">
            <canvas ref={canvas} width={OUT_W} height={OUT_H} className="size-full" />
            {!playing && edit.clips.length > 0 && time === 0 && selAsset && <AssetImage asset={selAsset} preferThumb className="absolute inset-0 size-full" />}
            {edit.clips.length === 0 && <div className="absolute inset-0 flex items-center justify-center p-6 text-center font-meta text-[12px] text-white/50">{t('Add clips from the bin or assemble from the shotlist')}</div>}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <IconButton variant="primary" label={playing ? t('Stop') : t('Play preview')} onClick={play} disabled={!edit.clips.length}>{playing ? <Square /> : <Play />}</IconButton>
            <span className="num font-meta text-[13px]">{duration(time)} / {duration(total)}</span>
            <Badge tone={total > edit.targetLengthSec * 1.15 ? 'honey' : 'outline'}>{t('Target {targetLengthSec}s', { targetLengthSec: edit.targetLengthSec })}</Badge>
          </div>
        </div>

        {/* Inspector */}
        <Card className="h-fit space-y-4">
          {selected && selAsset ? (
            <>
              <div className="flex items-center justify-between"><span className="eyebrow">{t('Clip')}</span><IconButton size="xs" label={t('Remove from timeline')} onClick={() => { set({ clips: edit.clips.filter((c) => c.id !== selected.id) }); setSel(null) }}><Trash2 /></IconButton></div>
              <div className="truncate text-[13px] font-medium">{selAsset.name}</div>
              {selAsset.kind === 'video' ? (
                <>
                  <Slider label={t('In')} value={selected.inSec} onChange={(v) => updClip(selected.id, { inSec: Math.min(v, selected.outSec - 0.2) })} min={0} max={selAsset.durationSec ?? 10} step={0.1} format={(v) => `${v.toFixed(1)} s`} />
                  <Slider label={t('Out')} value={selected.outSec} onChange={(v) => updClip(selected.id, { outSec: Math.max(v, selected.inSec + 0.2) })} min={0} max={selAsset.durationSec ?? 10} step={0.1} format={(v) => `${v.toFixed(1)} s`} />
                  <Field label={t('Speed')}><Segmented value={String(selected.speed)} onChange={(v) => updClip(selected.id, { speed: Number(v) })} options={['0.5', '0.75', '1', '1.5', '2'].map((v) => ({ value: v, label: `${v}×` }))} /></Field>
                  <Checkbox checked={!selected.muted} onChange={(v) => updClip(selected.id, { muted: !v })} label={<span className="inline-flex items-center gap-1.5">{selected.muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}{t('Original sound')}</span>} />
                </>
              ) : (
                <Slider label={t('Duration')} value={selected.outSec} onChange={(v) => updClip(selected.id, { inSec: 0, outSec: v })} min={0.5} max={8} step={0.5} format={(v) => `${v} s`} />
              )}
              <div className="font-meta text-[11.5px] text-muted">{t('On timeline: {0}s', { '0': clipLength(selected).toFixed(1) })}</div>
            </>
          ) : selectedText ? (
            <>
              <div className="flex items-center justify-between"><span className="eyebrow">{t('Text')}</span><IconButton size="xs" label={t('Delete text')} onClick={() => { set({ texts: edit.texts.filter((tt) => tt.id !== selectedText.id) }); setSelText(null) }}><Trash2 /></IconButton></div>
              <Textarea rows={2} value={selectedText.text} onChange={(e) => updText(selectedText.id, { text: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <Field label={t('Start')}><Input type="number" step={0.1} min={0} value={selectedText.startSec} onChange={(e) => updText(selectedText.id, { startSec: Number(e.target.value) })} /></Field>
                <Field label={t('End')}><Input type="number" step={0.1} min={0} value={selectedText.endSec} onChange={(e) => updText(selectedText.id, { endSec: Number(e.target.value) })} /></Field>
              </div>
              <Field label={t('Position')}><Segmented value={selectedText.position} onChange={(v) => updText(selectedText.id, { position: v })} options={[{ value: 'top', label: t('Top') }, { value: 'center', label: t('Centre') }, { value: 'bottom', label: t('Bottom') }]} /></Field>
              <Slider label={t('Size')} value={selectedText.size} onChange={(v) => updText(selectedText.id, { size: v })} min={40} max={140} />
              <div className="flex items-center gap-3"><input type="color" value={selectedText.color} onChange={(e) => updText(selectedText.id, { color: e.target.value })} className="h-8 w-10 rounded border border-line" aria-label={t('Text colour')} /><Checkbox checked={selectedText.background} onChange={(v) => updText(selectedText.id, { background: v })} label={t('Label background')} /></div>
            </>
          ) : (
            <>
              <div className="eyebrow">{t('Project')}</div>
              <Field label={t('Frame rate')}><Segmented value={String(edit.fps)} onChange={(v) => set({ fps: Number(v) as 30 | 60 })} options={[{ value: '30', label: t('30 fps') }, { value: '60', label: t('60 fps') }]} /></Field>
              <Field label={t('Target length')}><Select value={String(edit.targetLengthSec)} onChange={(e) => set({ targetLengthSec: Number(e.target.value) })} options={['15', '20', '25', '30', '35', '45', '60', '90'].map((v) => ({ value: v, label: `${v} s` }))} /></Field>
              <p className="text-[12px] text-muted">{t('Select a clip or text on the timeline to edit it. Output: {OUT_W}×{OUT_H} (9:16){0}', { OUT_W: OUT_W, OUT_H: OUT_H, '0': fmt ? `, ${fmt.ext.toUpperCase()}` : '' })}.</p>
              <div className="border-t border-line pt-4">
                <div className="mb-2 flex items-center gap-2"><span className="eyebrow">{t('AI editing')}</span><PreparedBadge /></div>
                <ul className="space-y-1.5 text-[12.5px] text-muted">
                  <li className="flex gap-2"><Sparkles className="mt-0.5 size-3.5 shrink-0" />{t('Best-take detection and auto-trim')}</li>
                  <li className="flex gap-2"><Sparkles className="mt-0.5 size-3.5 shrink-0" />{t('Beat-synced cuts to music')}</li>
                  <li className="flex gap-2"><Sparkles className="mt-0.5 size-3.5 shrink-0" />{t('Automatic subtitles')}</li>
                </ul>
                <p className="mt-2 text-[11.5px] text-faint">{t('Not available yet — they need a video-capable AI service. “Assemble from shotlist” is rule-based and works offline.')}</p>
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Timeline */}
      <Card className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <span className="eyebrow">{t('Timeline · {length} clips · {total}', { length: edit.clips.length, total: duration(total) })}</span>
          <Button size="xs" icon={<Type />} onClick={() => { const tt: TextLayer = { id: uid('txt'), text: t('Your text'), startSec: Math.max(0, time - 0.5), endSec: Math.max(2, time + 2), position: 'center', size: 78, color: '#FFFFFF', background: false }; set({ texts: [...edit.texts, tt] }); setSel(null); setSelText(tt.id) }}>{t('Add text')}</Button>
        </div>
        {edit.clips.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line py-8 text-center text-[12.5px] text-muted"><Film className="mx-auto mb-2 size-5" />{t('Click clips in the bin to add them')}</div>
        ) : (
          <div className="scrollbar-none overflow-x-auto">
            <div style={{ minWidth: Math.max(600, total * 60) }}>
              <DndContext accessibility={dndAccessibility} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={edit.clips.map((c) => c.id)} strategy={horizontalListSortingStrategy}>
                  <div className="flex gap-1">
                    {edit.clips.map((c) => <ClipBlock key={c.id} clip={c} asset={assetOf(c)} total={total} selected={sel === c.id} onSelect={() => { setSel(c.id); setSelText(null) }} />)}
                  </div>
                </SortableContext>
              </DndContext>
              <div className="relative mt-2 h-8">
                {edit.texts.map((tt) => (
                  <button key={tt.id} onClick={() => { setSelText(tt.id); setSel(null) }} className={cn('absolute top-0 h-7 truncate rounded-md px-2 text-left font-meta text-[11px] font-semibold', selText === tt.id ? 'bg-ink text-paper' : 'bg-honey-light text-ink-2')} style={{ left: `${(tt.startSec / Math.max(total, 0.1)) * 100}%`, width: `${(Math.max(0.3, tt.endSec - tt.startSec) / Math.max(total, 0.1)) * 100}%` }}>
                    {tt.text}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </Card>

      <Modal open={exportOpen} onClose={() => { if (exporting) { cancel.current.cancelled = true } setExportOpen(false) }} eyebrow={t('Export')} title={t('Export final video')} size="md"
        footer={result ? <><Button variant="ghost" onClick={() => setExportOpen(false)}>{t('Close')}</Button><Button variant="primary" icon={<Download />} onClick={() => downloadBlob(result.blob, result.asset.name)}>{t('Download ({size}', { size: bytes(result.blob.size) })})</Button></> : exporting ? <Button onClick={() => { cancel.current.cancelled = true }}>{t('Cancel export')}</Button> : <><Button variant="ghost" onClick={() => setExportOpen(false)}>{t('Cancel')}</Button><Button variant="primary" onClick={doExport}>{t('Start export')}</Button></>}>
        {result ? (
          <div className="text-[13.5px]"><Check className="mb-2 size-6 text-sage" />{tr('Saved to the Media Library as {name} (category “final”, linked to this reel). It’s included in the reel’s publish package.', { name: <b>{result.asset.name}</b> })}</div>
        ) : (
          <div className="space-y-4 text-[13.5px]">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-paper-2 p-3"><div className="font-meta font-bold">{OUT_W}×{OUT_H}</div><div className="eyebrow mt-1">9:16</div></div>
              <div className="rounded-xl bg-paper-2 p-3"><div className="font-meta font-bold">{t('{fps} fps', { fps: edit.fps })}</div><div className="eyebrow mt-1">{t('Frame rate')}</div></div>
              <div className="rounded-xl bg-paper-2 p-3"><div className="font-meta font-bold">{fmt?.ext.toUpperCase() ?? '—'}</div><div className="eyebrow mt-1">{t('Format')}</div></div>
            </div>
            {fmt?.ext === 'webm' && <p className="text-[12.5px] text-muted">{t('This browser records WebM. Instagram accepts MP4 — if upload fails, open the file in your phone’s editor or export from Safari/Chrome with MP4 support.')}</p>}
            <p className="text-muted">{t('The video is rendered in real time on this device (~{total} seconds). Keep this tab visible during export.', { total: Math.ceil(total) })}</p>
            {exporting && <><Progress value={progress * 100} /><div className="num text-center font-meta text-[12px] text-muted">{Math.round(progress * 100)}%</div></>}
          </div>
        )}
      </Modal>
      <MediaPicker open={pick} onClose={() => setPick(false)} kind="any" multiple defaults={{ reelId: reel.id }} uploadCategory="raw" onPick={addClips} title={t('Add clips')} />
    </PageContainer>
  )
}

function ClipBlock({ clip, asset, total, selected, onSelect }: { clip: TimelineClip; asset?: MediaAsset; total: number; selected: boolean; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: clip.id })
  const len = clipLength(clip)
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} onClick={onSelect} style={{ transform: CSS.Transform.toString(transform), transition, width: `${(len / Math.max(total, 0.1)) * 100}%`, minWidth: 56 }} className={cn('relative h-20 cursor-grab overflow-hidden rounded-lg border-2 active:cursor-grabbing', selected ? 'border-ink' : 'border-transparent')}>
      {asset ? <AssetImage asset={asset} preferThumb className="size-full" /> : <div className="size-full bg-rose-light" />}
      <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1 font-meta text-[10px] text-white">{t('{0}s{02}', { '0': len.toFixed(1), '02': clip.speed !== 1 ? ` · ${clip.speed}×` : '' })}</span>
      {clip.muted && <VolumeX className="absolute top-1 right-1 size-3.5 rounded bg-black/50 p-0.5 text-white" />}
    </div>
  )
}
