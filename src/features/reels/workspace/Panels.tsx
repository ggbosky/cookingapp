import { useState } from 'react'
import { useNavigate } from 'react-router'
import JSZip from 'jszip'
import { Check, Clapperboard, Film, Link2, Package, RefreshCw, Star, Upload, Wand2, BarChart3, ExternalLink } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Input, Select, Textarea, Checkbox, NumberInput } from '@/components/ui'
import { AssetImage, FileDrop } from '@/components/shared/media'
import { SourceBadge } from '@/components/shared/badges'
import { RecipePicker, RecipeCover } from '@/components/shared/pickers'
import { repo, useSettings, useTable } from '@/data/store'
import { CONTENT_STATUSES, FOOTAGE_CATEGORIES, HOOK_TYPES, type HookType, type MediaAsset, type Recipe, type ReelProject, type Scene, type Shot } from '@/data/schema'
import { buildContext, useAI, type HookDraft } from '@/ai'
import { ACCEPTED_MEDIA, getAssetBlob, importFiles } from '@/services/media'
import { generateForReel } from '@/services/reels'
import { sortFinal, sortFilming } from '@/lib/filming'
import { bytes, cn, downloadBlob, duration, labelize, safeFilename, sum, copyText } from '@/lib/utils'
import { fmtDate, todayISO } from '@/lib/dates'
import { attempt, confirmDialog, toast } from '@/stores/ui'
import { STATUS_LABEL } from '../status'
import { ReelSettingsForm } from '../ReelSettingsForm'
import { t, tn, tr } from '@/i18n'

/* ───────────────────────── Overview ───────────────────────── */

export function OverviewTab({ reel, recipe, shots }: { reel: ReelProject; recipe?: Recipe; shots: Shot[] }) {
  const nav = useNavigate()
  const collabs = useTable('collaborations')
  const [pick, setPick] = useState(false)
  const [busy, setBusy] = useState(false)
  const upd = (p: Partial<ReelProject>) => repo.update('reels', reel.id, p)

  const regenConcept = async () => {
    if (!recipe) return toast.error(t('Link a recipe first'))
    setBusy(true)
    const res = await attempt(() => generateForReel(reel, recipe, { concept: true }), t('Concept generation failed'))
    setBusy(false)
    if (res) toast.success(t('New concept'), res.provider)
  }
  const linkRecipe = async (r: Recipe) => {
    await upd({ recipeId: r.id })
    if (shots.length === 0 && (await confirmDialog({ title: t('Generate concept and shotlist?'), description: t('Build a shotlist from the steps of “{title}”.', { title: r.title }), confirmLabel: t('Generate') }))) {
      setBusy(true)
      await attempt(() => generateForReel({ ...reel, recipeId: r.id }, r), t('Generation failed'))
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-6">
        <Card className="p-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><span className="eyebrow">{t('Concept')}</span>{reel.concept?.meta && <SourceBadge meta={reel.concept.meta} />}</div>
            <Button size="sm" variant="ghost" icon={<RefreshCw />} loading={busy} onClick={regenConcept} disabled={!recipe}>{t('New concept')}</Button>
          </div>
          {!reel.concept ? (
            <p className="text-[13px] text-muted">{recipe ? t('No concept yet.') : t('Link a recipe to generate a concept.')}{' '}{t('You can also write your notes below.')}</p>
          ) : (
            <div className="space-y-4">
              <h2 className="display text-[34px] leading-tight">{reel.concept.title}</h2>
              <p className="text-[14.5px] leading-relaxed text-ink-2">{reel.concept.idea}</p>
              <p className="text-[13.5px] leading-relaxed text-muted">{reel.concept.concept}</p>
              <div className="grid gap-4 md:grid-cols-2">
                <Block label={t('Hook')}>{reel.concept.hook}</Block>
                <Block label={t('Opening scene')}>{reel.concept.openingScene}</Block>
                <Block label={t('Closing scene')}>{reel.concept.closingScene}</Block>
                <Block label={t('Call to action')}>{reel.concept.cta}</Block>
              </div>
              <div>
                <div className="eyebrow mb-2">{t('Structure · {recommendedLengthSec}s', { recommendedLengthSec: reel.concept.recommendedLengthSec })}</div>
                <ol className="space-y-1.5 text-[13.5px] text-ink-2">{reel.concept.structure.map((s, i) => <li key={i} className="flex gap-2"><span className="font-meta text-sage-dark">{i + 1}.</span>{s}</li>)}</ol>
              </div>
            </div>
          )}
        </Card>
        <Card>
          <div className="eyebrow mb-3">{t('Settings')}</div>
          <ReelSettingsForm value={reel.settings} onChange={(settings) => upd({ settings })} />
          <p className="mt-3 text-[11.5px] text-muted">{t('Changing settings doesn’t rewrite the shotlist — use “New concept” or “Regenerate” in Shotlist.')}</p>
        </Card>
        <Card className="grid gap-4 md:grid-cols-2">
          <Field label={t('Notes')}><Textarea rows={4} value={reel.notes} onChange={(e) => upd({ notes: e.target.value })} placeholder={t('Props to buy, ideas, references…')} /></Field>
          <Field label={t('Filming notes')}><Textarea rows={4} value={reel.filmingNotes} onChange={(e) => upd({ filmingNotes: e.target.value })} placeholder={t('Written during filming')} /></Field>
        </Card>
      </div>
      <aside className="space-y-4">
        <Card>
          <div className="eyebrow mb-2">{t('Recipe')}</div>
          {recipe ? (
            <div className="flex items-center gap-3">
              <RecipeCover recipe={recipe} className="size-14 shrink-0" />
              <div className="min-w-0 flex-1"><div className="truncate text-[14px] font-medium">{recipe.title}</div><button className="link font-meta text-[11.5px]" onClick={() => nav(`/recipes/${recipe.id}`)}>{t('Open recipe')}</button></div>
              <Button size="xs" variant="ghost" onClick={() => setPick(true)}>{t('Change')}</Button>
            </div>
          ) : (
            <Button icon={<Link2 />} onClick={() => setPick(true)}>{t('Link a recipe')}</Button>
          )}
        </Card>
        <Card className="grid gap-3">
          <Field label={t('Status')}><Select value={reel.status} onChange={(e) => upd({ status: e.target.value as ReelProject['status'] })} options={CONTENT_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} /></Field>
          <Field label={t('Filming date')}><Input type="date" value={reel.filmingDate ?? ''} onChange={(e) => upd({ filmingDate: e.target.value || undefined })} /></Field>
          <Field label={t('Publish date')}><Input type="date" value={reel.publishDate ?? ''} onChange={(e) => upd({ publishDate: e.target.value || undefined })} /></Field>
          <Field label={t('Deadline')}><Input type="date" value={reel.deadline ?? ''} onChange={(e) => upd({ deadline: e.target.value || undefined })} /></Field>
          <Field label={t('Collaboration')}>
            <Select value={reel.collaborationId ?? ''} onChange={async (e) => {
              const id = e.target.value || undefined
              for (const c of collabs) {
                const has = c.reelIds.includes(reel.id)
                if (c.id === id && !has) await repo.update('collaborations', c.id, { reelIds: [...c.reelIds, reel.id] })
                if (c.id !== id && has) await repo.update('collaborations', c.id, { reelIds: c.reelIds.filter((x) => x !== reel.id) })
              }
              upd({ collaborationId: id })
            }} options={[{ value: '', label: t('None') }, ...collabs.map((c) => ({ value: c.id, label: c.brand }))]} />
          </Field>
        </Card>
      </aside>
      <RecipePicker open={pick} onClose={() => setPick(false)} onPick={([r]) => r && linkRecipe(r)} />
    </div>
  )
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="rounded-[12px] bg-paper-2/60 p-3.5"><div className="eyebrow mb-1">{label}</div><div className="text-[13.5px] leading-relaxed text-ink-2">{children}</div></div>
}

/* ───────────────────────── Storyboard ───────────────────────── */

export function StoryboardTab({ reel, shots, recipe }: { reel: ReelProject; shots: Shot[]; recipe?: Recipe }) {
  const media = useTable('media')
  const scenes = reel.storyboard
  const total = sum(scenes.map((s) => s.durationSec))
  const target = reel.settings.targetLengthSec
  const updScene = (id: string, p: Partial<Scene>) => repo.update('reels', reel.id, { storyboard: scenes.map((s) => (s.id === id ? { ...s, ...p } : s)) })
  const rebuild = async () => {
    if (scenes.length && !(await confirmDialog({ title: t('Rebuild storyboard from shotlist?'), description: t('On-screen text you wrote will be replaced.'), confirmLabel: t('Rebuild') }))) return
    const { storyboardFromShots } = await import('@/ai/local/reels')
    await repo.update('reels', reel.id, { storyboard: storyboardFromShots(sortFinal(shots).filter((s) => s.status !== 'skipped'), recipe) })
  }
  const thumbFor = (shotId?: string) => media.find((m) => m.shotId === shotId && m.kind !== 'audio')
  if (scenes.length === 0) return <EmptyState icon={<Film />} title={t('No storyboard yet')} description={t('The storyboard is built from your shotlist in final order.')} action={<Button variant="primary" disabled={!shots.length} onClick={rebuild}>{t('Build from shotlist')}</Button>} />
  let tt = 0
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="font-meta text-[13px]"><b className="num">{duration(total)}</b> <span className="text-muted">{t('of {target} target', { target: duration(target) })}</span></div>
        {total > target * 1.15 && <Badge tone="honey">{t('{0}s too long — shorten or skip shots', { '0': Math.round(total - target) })}</Badge>}
        {total < target * 0.8 && <Badge tone="sky">{t('{0}s short', { '0': Math.round(target - total) })}</Badge>}
        <Button size="sm" variant="ghost" icon={<RefreshCw />} className="ml-auto" onClick={rebuild}>{t('Rebuild from shotlist')}</Button>
      </div>
      <div className="mb-6 flex h-3 overflow-hidden rounded-full bg-paper-2">
        {scenes.map((s, i) => <div key={s.id} style={{ width: `${(s.durationSec / Math.max(total, target)) * 100}%` }} className={cn('h-full border-r border-white', i % 2 ? 'bg-sage' : 'bg-sage-dark')} title={s.title} />)}
      </div>
      <div className="scrollbar-none flex gap-3 overflow-x-auto pb-3">
        {scenes.map((s, i) => {
          const start = tt
          tt += s.durationSec
          const shot = shots.find((x) => x.id === s.shotId)
          const thumb = thumbFor(s.shotId)
          return (
            <div key={s.id} className="w-[190px] shrink-0">
              <div className="relative aspect-[9/16] overflow-hidden rounded-[14px] bg-ink/90">
                {thumb ? <AssetImage asset={thumb} preferThumb className="size-full opacity-90" /> : <div className="flex size-full items-center justify-center p-4 text-center font-meta text-[11px] text-white/50">{shot ? `${labelize(shot.angle)} · ${labelize(shot.shotType)}` : t('Scene')}</div>}
                {s.onScreenText && <div className="absolute inset-x-3 top-[38%] text-center font-display text-[19px] leading-tight text-white drop-shadow">{s.onScreenText}</div>}
                <div className="absolute top-2 left-2 rounded-full bg-black/50 px-2 py-0.5 font-meta text-[10px] font-semibold text-white">{i + 1} · {duration(start)}</div>
                {shot?.status === 'done' && <Check className="absolute top-2 right-2 size-4 rounded-full bg-sage p-0.5 text-white" />}
              </div>
              <div className="mt-2 truncate text-[12.5px] font-semibold">{s.title}</div>
              <Input className="mt-1.5 h-8 text-[12px]" value={s.onScreenText} onChange={(e) => updScene(s.id, { onScreenText: e.target.value })} placeholder={t('On-screen text')} />
              <div className="mt-1.5 flex items-center gap-1.5"><NumberInput className="h-8 w-[96px]" value={s.durationSec} onChange={(v) => updScene(s.id, { durationSec: v ?? 1 })} min={0.5} step={0.5} suffix="s" /></div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ───────────────────────── Hooks ───────────────────────── */

export function HooksTab({ reel, recipe }: { reel?: ReelProject; recipe?: Recipe }) {
  const ai = useAI()
  const saved = useTable('hooks').filter((h) => (reel ? h.reelId === reel.id : true) && (recipe ? h.recipeId === recipe.id : true))
  const [types, setTypes] = useState<HookType[]>([...HOOK_TYPES])
  const [drafts, setDrafts] = useState<HookDraft[]>([])
  const [busy, setBusy] = useState(false)
  const gen = async () => {
    if (!recipe) return toast.error(t('Choose a recipe first'))
    setBusy(true)
    try {
      setDrafts(await ai.generateHooks(recipe, types, await buildContext()))
    } catch (e) {
      toast.error(t('Could not generate hooks'), e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  const save = async (h: HookDraft) => {
    await repo.create('hooks', { ...h, recipeId: recipe?.id, reelId: reel?.id, favorite: false, meta: ai.meta() })
    toast.success(t('Hook saved'))
  }
  const useHook = async (h: HookDraft) => {
    if (!reel) return
    await repo.update('reels', reel.id, (r) => ({ concept: r.concept ? { ...r.concept, hook: `${h.text} — ${h.visual}` } : r.concept, settings: { ...r.settings, hookStyle: h.type } }))
    toast.success(t('Hook applied to the reel concept'))
  }
  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {HOOK_TYPES.map((tt) => <button key={tt} onClick={() => setTypes((x) => (x.includes(tt) ? x.filter((y) => y !== tt) : [...x, tt]))} className={cn('rounded-full border px-3 py-1.5 font-meta text-[12px] font-semibold', types.includes(tt) ? 'border-ink bg-ink text-paper' : 'border-line bg-white text-muted')}>{labelize(tt)}</button>)}
        </div>
        <Button className="ml-auto" variant="primary" icon={<Wand2 />} loading={busy} disabled={!types.length || !recipe} onClick={gen}>{drafts.length ? t('More hooks') : t('Generate hooks')}</Button>
      </Card>
      {!recipe && <p className="text-[13px] text-muted">{t('Hooks are written for a specific recipe — link or choose one first.')}</p>}
      {drafts.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {drafts.map((h, i) => (
            <Card key={i}>
              <div className="mb-2 flex items-center gap-2"><Badge tone="sage">{labelize(h.type)}</Badge><span className="font-meta text-[11px] text-muted">{t('{durationSec}s · {shotType}', { durationSec: h.durationSec, shotType: h.shotType })}</span><SourceBadge isAI={ai.isAI} className="ml-auto" /></div>
              <div className="font-display text-[22px] leading-tight">“{h.text}”</div>
              <p className="mt-2 text-[13px] text-ink-2"><b>{t('Visual:')}</b> {h.visual}</p>
              <p className="mt-1 text-[12.5px] text-muted">{h.why}</p>
              <div className="mt-3 flex gap-2">
                <Button size="xs" icon={<Star />} onClick={() => save(h)}>{t('Save')}</Button>
                {reel && <Button size="xs" variant="accent" onClick={() => useHook(h)}>{t('Use for this reel')}</Button>}
                <Button size="xs" variant="ghost" onClick={async () => { await copyText(h.text); toast.success(t('Copied')) }}>{t('Copy')}</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {saved.length > 0 && (
        <div>
          <div className="eyebrow mb-3">{t('Saved hooks')}</div>
          <div className="grid gap-2 md:grid-cols-2">
            {saved.map((h) => (
              <Card key={h.id} className="flex items-start gap-3">
                <button onClick={() => repo.update('hooks', h.id, { favorite: !h.favorite })} aria-label={t('Favourite')}><Star className={cn('size-4', h.favorite ? 'fill-honey text-honey' : 'text-faint')} /></button>
                <div className="min-w-0 flex-1"><div className="text-[14px] font-medium">“{h.text}”</div><div className="mt-0.5 text-[12px] text-muted">{labelize(h.type)} · {h.visual}</div></div>
                <Button size="xs" variant="ghost" onClick={() => repo.remove('hooks', h.id)}>{t('Remove')}</Button>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* ───────────────────────── Footage ───────────────────────── */

export function FootageTab({ reel, shots }: { reel: ReelProject; shots: Shot[] }) {
  const nav = useNavigate()
  const ai = useAI()
  const media = useTable('media').filter((m) => m.reelId === reel.id)
  const [progress, setProgress] = useState<string | null>(null)
  const videos = media.filter((m) => m.kind === 'video')
  const upload = async (files: File[]) => {
    setProgress(`0 / ${files.length}`)
    const { ok, errors } = await importFiles(files, { reelId: reel.id, recipeId: reel.recipeId, category: 'raw' }, (d, tt) => setProgress(`${d} / ${tt}`))
    setProgress(null)
    errors.forEach((e) => toast.error(t('Import failed'), e))
    if (ok.length) toast.success(tn(ok.length, '{n} file imported', '{n} files imported'), t('Stored locally on this device.'))
  }
  const upd = (m: MediaAsset, p: Partial<MediaAsset>) => repo.update('media', m.id, p)
  return (
    <div className="space-y-5">
      <FileDrop accept={ACCEPTED_MEDIA} onFiles={upload} disabled={!!progress}>
        <div className="flex items-center justify-center gap-3 py-5 text-[13px]"><Upload className="size-4 text-muted" />{progress ? t('Importing {progress}…', { progress: progress }) : <span>{tr('Drop clips and photos here (MP4, MOV, WebM, JPG, PNG) or {browse}', { browse: <b>{t('browse')}</b> })}</span>}</div>
      </FileDrop>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-meta text-[12.5px] text-muted">{t('{length} clips · {0} · {02}', { length: videos.length, '0': duration(sum(videos.map((v) => v.durationSec ?? 0))), '02': bytes(sum(media.map((m) => m.size))) })}</span>
        <Badge tone="outline" title={ai.isAI ? t('Vision analysis of clips is not implemented yet') : t('Requires an AI vision provider')}>{t('Auto clip analysis · coming later')}</Badge>
        <Button className="ml-auto" variant="primary" icon={<Clapperboard />} disabled={!videos.length} onClick={() => nav(`/video/${reel.id}`)}>{t('Open in Video Studio')}</Button>
      </div>
      {media.length === 0 ? (
        <EmptyState compact icon={<Film />} title={t('No footage yet')} description={t('Import clips after filming. Tag each with a category and the shot it covers.')} />
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {media.map((m) => (
            <Card key={m.id} padded={false} className={cn('overflow-hidden', m.status === 'unusable' && 'opacity-60')}>
              <div className="relative">
                <AssetImage asset={m} preferThumb className="aspect-[9/12]" />
                {m.durationSec ? <span className="absolute right-2 bottom-2 rounded bg-black/60 px-1.5 py-0.5 font-meta text-[10.5px] text-white">{duration(m.durationSec)}</span> : null}
                <button onClick={() => upd(m, { favorite: !m.favorite })} className="absolute top-2 right-2 rounded-full bg-white/90 p-1" aria-label={t('Favourite')}><Star className={cn('size-3.5', m.favorite ? 'fill-honey text-honey' : 'text-muted')} /></button>
              </div>
              <div className="space-y-1.5 p-2.5">
                <div className="truncate text-[12px] font-medium" title={m.name}>{m.name}</div>
                <Select className="h-8 text-[12px]" value={m.footageCategory ?? ''} onChange={(e) => upd(m, { footageCategory: (e.target.value || undefined) as MediaAsset['footageCategory'] })} options={[{ value: '', label: t('Category…') }, ...FOOTAGE_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))]} />
                <Select className="h-8 text-[12px]" value={m.shotId ?? ''} onChange={(e) => upd(m, { shotId: e.target.value || undefined })} options={[{ value: '', label: t('Link to shot…') }, ...sortFinal(shots).map((s, i) => ({ value: s.id, label: `${i + 1}. ${s.title}` }))]} />
                <Select className="h-8 text-[12px]" value={m.status} onChange={(e) => upd(m, { status: e.target.value as MediaAsset['status'] })} options={['new', 'reviewed', 'selected', 'unusable', 'used'].map((v) => ({ value: v, label: labelize(v) }))} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

/* ───────────────────────── Publish ───────────────────────── */

export function PublishTab({ reel, recipe, shots }: { reel: ReelProject; recipe?: Recipe; shots: Shot[] }) {
  const nav = useNavigate()
  const profile = useSettings('profile')
  const media = useTable('media')
  const perf = useTable('performance').filter((p) => p.reelId === reel.id)
  const finals = media.filter((m) => m.reelId === reel.id && m.category === 'final' && m.kind === 'video')
  const cover = media.find((m) => m.id === reel.coverAssetId)
  const [url, setUrl] = useState(reel.publishedUrl ?? '')
  const [busy, setBusy] = useState(false)
  const [include, setInclude] = useState({ video: true, cover: true, caption: true, shotlist: true, recipe: true })
  const done = shots.filter((s) => s.status === 'done').length
  const checks = [
    { ok: shots.length > 0 && done >= shots.filter((s) => s.status !== 'skipped').length, label: t('All shots filmed'), detail: `${done}/${shots.filter((s) => s.status !== 'skipped').length}` },
    { ok: finals.length > 0, label: t('Final video exported'), detail: finals.length ? finals[0].name : t('Export in Video Studio') },
    { ok: !!reel.caption?.text, label: t('Caption written'), detail: reel.caption ? `${reel.caption.text.length} chars` : t('Caption tab') },
    { ok: !!reel.coverAssetId, label: t('Cover created'), detail: reel.coverAssetId ? t('Saved') : t('Cover tab') },
    { ok: !!reel.publishDate, label: t('Publish date set'), detail: reel.publishDate ? fmtDate(reel.publishDate) : t('Overview') },
  ]
  const exportPackage = async () => {
    setBusy(true)
    try {
      const zip = new JSZip()
      const base = safeFilename(reel.title)
      if (include.caption && reel.caption) zip.file('caption.txt', reel.caption.text)
      if (include.shotlist && shots.length) zip.file('shotlist.txt', sortFinal(shots).map((s, i) => `${i + 1}. ${s.title} [${s.angle}, ${s.shotType}, ${s.durationSec}s @ ${s.fps}fps] — ${s.status}\n   ${s.description}`).join('\n') + '\n\nFILMING ORDER\n' + sortFilming(shots).map((s, i) => `${i + 1}. ${s.title} (${s.setup})`).join('\n'))
      if (include.recipe && recipe) zip.file('recipe.txt', (await import('@/lib/recipe')).recipeToText(recipe))
      if (include.cover && cover) { const b = await getAssetBlob(cover); if (b) zip.file(`cover.${cover.mime.includes('png') ? 'png' : 'jpg'}`, b) }
      if (include.video && finals[0]) { const b = await getAssetBlob(finals[0]); if (b) zip.file(finals[0].name, b) }
      if (Object.keys(zip.files).length === 0) return toast.warning(t('Nothing to export yet'), t('Add a caption, cover or final video first.'))
      downloadBlob(await zip.generateAsync({ type: 'blob' }), `${base}-publish-package.zip`)
    } catch (e) {
      toast.error(t('Export failed'), e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  const markPublished = async () => {
    await repo.update('reels', reel.id, { status: 'published', publishedUrl: url || undefined, publishDate: reel.publishDate && reel.publishDate <= todayISO() ? reel.publishDate : todayISO() })
    if (reel.recipeId) await repo.update('recipes', reel.recipeId, (r) => ({ status: r.status === 'archived' ? r.status : ('filmed' as const) }))
    toast.success(t('Marked as published'), t('Log the results in Analytics after a few days.'))
  }
  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
        <Card>
          <div className="eyebrow mb-3">{t('Checklist')}</div>
          <ul className="divide-y divide-line">
            {checks.map((c) => <li key={c.label} className="flex items-center gap-3 py-2.5"><span className={cn('flex size-5 items-center justify-center rounded-full', c.ok ? 'bg-sage text-white' : 'border border-line-strong')}>{c.ok && <Check className="size-3" />}</span><span className="flex-1 text-[13.5px]">{c.label}</span><span className="font-meta text-[11.5px] text-muted">{c.detail}</span></li>)}
          </ul>
        </Card>
        <Card>
          <div className="eyebrow mb-3">{t('Export package')}</div>
          <p className="mb-3 text-[13px] text-muted">{t('Everything you need to post manually — Cookflow does not post to Instagram for you.')}</p>
          <div className="grid gap-2 md:grid-cols-2">
            <Checkbox checked={include.video} onChange={(v) => setInclude({ ...include, video: v })} disabled={!finals.length} label={finals[0] ? t('Final video ({size})', { size: bytes(finals[0].size) }) : t('Final video — none yet')} />
            <Checkbox checked={include.cover} onChange={(v) => setInclude({ ...include, cover: v })} disabled={!cover} label={cover ? t('Cover image') : t('Cover — none yet')} />
            <Checkbox checked={include.caption} onChange={(v) => setInclude({ ...include, caption: v })} disabled={!reel.caption} label={reel.caption ? t('Caption + hashtags') : t('Caption — none yet')} />
            <Checkbox checked={include.shotlist} onChange={(v) => setInclude({ ...include, shotlist: v })} disabled={!shots.length} label={t('Shotlist')} />
            <Checkbox checked={include.recipe} onChange={(v) => setInclude({ ...include, recipe: v })} disabled={!recipe} label={t('Recipe text')} />
          </div>
          <Button className="mt-4" icon={<Package />} loading={busy} onClick={exportPackage}>{t('Download ZIP')}</Button>
        </Card>
      </div>
      <aside className="space-y-4">
        <Card className="grid gap-3">
          <div className="eyebrow">{t('Publishing')}</div>
          {reel.status === 'published' ? <Badge tone="ink">{t('Published {0}', { '0': reel.publishDate ? fmtDate(reel.publishDate) : '' })}</Badge> : null}
          <Field label={t('Post URL (optional)')}><Input value={url} onChange={(e) => setUrl(e.target.value)} onBlur={() => repo.update('reels', reel.id, { publishedUrl: url || undefined })} placeholder="https://www.instagram.com/reel/…" /></Field>
          {reel.publishedUrl && /^https?:\/\//.test(reel.publishedUrl) && <a href={reel.publishedUrl} target="_blank" rel="noreferrer noopener" className="link inline-flex items-center gap-1 text-[12.5px]">{t('Open post')}{' '}<ExternalLink className="size-3" /></a>}
          {reel.status !== 'published' && <Button variant="primary" icon={<Check />} onClick={markPublished}>{t('Mark as published')}</Button>}
          <Button icon={<BarChart3 />} onClick={() => nav(`/analytics?new=1&reel=${reel.id}`)}>{perf.length ? t('Results logged ({n}) — add another', { n: perf.length }) : t('Log results')}</Button>
          <p className="text-[11.5px] text-muted">{profile.instagram ? t('Results are entered manually from Instagram Insights for @{handle}.', { handle: profile.instagram }) : t('Results are entered manually from Instagram Insights.')}</p>
        </Card>
      </aside>
    </div>
  )
}

