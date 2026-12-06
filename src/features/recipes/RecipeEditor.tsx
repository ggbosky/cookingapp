import { useEffect, useMemo, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router'
import { ArrowDown, ArrowLeft, ArrowUp, ClipboardPaste, ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { Button, Card, ChipInput, Field, IconButton, Input, Modal, NumberInput, PageContainer, Section, Select, Textarea, ToggleChips, Checkbox, EmptyState } from '@/components/ui'
import { MediaPicker } from '@/components/shared/pickers'
import { AssetImage } from '@/components/shared/media'
import { useRow, useSettings, repo } from '@/data/store'
import { DIFFICULTIES, RECIPE_CATEGORIES, RECIPE_STATUSES, SHOPPING_CATEGORIES, type Ingredient, type Recipe, type RecipeStep } from '@/data/schema'
import { emptyRecipe, saveRecipe } from '@/services/recipes'
import { parseIngredientLine } from '@/lib/parse'
import { categorizeIngredient, extractMinutes, extractTempC } from '@/lib/food'
import { COMMON_UNITS } from '@/lib/units'
import { labelize, moveItem, nowIso, uid } from '@/lib/utils'
import { confirmDialog, toast } from '@/stores/ui'
import { t, tn } from '@/i18n'

export default function RecipeEditor() {
  const { id } = useParams()
  const existing = useRow('recipes', id)
  if (id && existing === undefined) return <PageContainer><div className="h-96 animate-pulse rounded-2xl bg-paper-2" /></PageContainer>
  if (id && existing === null) return <PageContainer><EmptyState title={t('Recipe not found')} action={<Link to="/recipes"><Button>{t('Back to library')}</Button></Link>} /></PageContainer>
  return <Editor initial={existing ?? undefined} key={existing?.id ?? 'new'} />
}

function Editor({ initial }: { initial?: Recipe }) {
  const nav = useNavigate()
  const profile = useSettings('profile')
  const [r, setR] = useState<Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'> & Partial<Pick<Recipe, 'id' | 'createdAt' | 'updatedAt'>>>(() => initial ?? emptyRecipe(profile.defaultServings))
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [paste, setPaste] = useState<'ingredients' | 'steps' | null>(null)
  const [pasteText, setPasteText] = useState('')
  const [pickCover, setPickCover] = useState(false)
  const [tipDraft, setTipDraft] = useState('')

  const set = <K extends keyof Recipe>(k: K, v: Recipe[K]) => { setR((x) => ({ ...x, [k]: v })); setDirty(true) }
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !saving && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    confirmDialog({ title: t('Discard unsaved changes?'), description: t('Your edits to this recipe have not been saved.'), confirmLabel: t('Discard'), tone: 'danger' }).then((ok) => (ok ? blocker.proceed() : blocker.reset()))
  }, [blocker])
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault() } }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const groups = useMemo(() => [...new Set(r.ingredients.map((i) => i.group).filter(Boolean))] as string[], [r.ingredients])

  const updIng = (idx: number, patch: Partial<Ingredient>) => set('ingredients', r.ingredients.map((i, j) => (j === idx ? { ...i, ...patch } : i)))
  const updStep = (idx: number, patch: Partial<RecipeStep>) => set('steps', r.steps.map((s, j) => (j === idx ? { ...s, ...patch } : s)))

  const validate = () => {
    const e: Record<string, string> = {}
    if (!r.title.trim()) e.title = t('Give the recipe a title')
    if (!r.servings || r.servings < 1) e.servings = t('At least 1 serving')
    r.ingredients.forEach((i, idx) => { if (!i.name.trim()) e[`ing${idx}`] = t('Name required') })
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const save = async () => {
    if (!validate()) return toast.error(t('Please fix the highlighted fields'))
    setSaving(true)
    try {
      const clean = {
        ...r,
        title: r.title.trim(),
        ingredients: r.ingredients.map((i) => ({ ...i, name: i.name.trim(), category: i.category ?? categorizeIngredient(i.name) })),
        steps: r.steps.filter((s) => s.text.trim()),
      }
      let saved: Recipe
      if (initial) saved = await saveRecipe({ ...(clean as Recipe) })
      else saved = await repo.create('recipes', { ...clean, history: [{ at: nowIso(), summary: t('Created') }] } as any)
      setDirty(false)
      toast.success(initial ? t('Recipe saved') : t('Recipe created'))
      setTimeout(() => nav(`/recipes/${saved.id}`), 0)
    } catch (e) {
      toast.error(t('Could not save'), String((e as Error)?.message ?? e))
    } finally {
      setSaving(false)
    }
  }

  const applyPaste = () => {
    const lines = pasteText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    if (paste === 'ingredients') {
      const parsed = lines.map(parseIngredientLine).filter(Boolean) as Ingredient[]
      set('ingredients', [...r.ingredients, ...parsed])
      toast.success(tn(parsed.length, '{n} ingredient added', '{n} ingredients added'))
    } else {
      const steps = lines.map((l) => l.replace(/^\d+[.)]\s*/, '')).map((text) => ({ id: uid('stp'), text, durationMin: extractMinutes(text), tempC: extractTempC(text) }))
      set('steps', [...r.steps, ...steps])
      toast.success(tn(steps.length, '{n} step added', '{n} steps added'))
    }
    setPaste(null)
    setPasteText('')
  }

  return (
    <PageContainer>
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link to={initial ? `/recipes/${initial.id}` : '/recipes'} className="inline-flex items-center gap-1.5 font-meta text-[12.5px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-3.5" /> {initial ? t('Back to recipe') : t('Recipe Library')}</Link>
        <div className="flex items-center gap-2">
          {dirty && <span className="font-meta text-[11.5px] text-muted">{t('Unsaved changes')}</span>}
          <Button variant="ghost" onClick={() => nav(-1)}>{t('Cancel')}</Button>
          <Button variant="primary" loading={saving} onClick={save}>{initial ? t('Save changes') : t('Create recipe')}</Button>
        </div>
      </div>
      <div className="eyebrow mb-2">{initial ? t('Edit recipe') : t('New recipe')}</div>
      <input
        value={r.title}
        onChange={(e) => set('title', e.target.value)}
        placeholder={t('Recipe title')}
        autoFocus={!initial}
        className="display w-full border-0 bg-transparent text-[46px] leading-tight text-ink outline-none placeholder:text-faint"
        aria-invalid={!!errors.title}
      />
      {errors.title && <p className="mt-1 text-[12px] text-rose">{errors.title}</p>}

      <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-10">
          <Field label={t('Short description')}><Textarea rows={2} value={r.description} onChange={(e) => set('description', e.target.value)} placeholder={t('What makes it special — one or two sentences.')} /></Field>

          <Section title={t('Ingredients')} actions={<><Button size="sm" variant="ghost" icon={<ClipboardPaste />} onClick={() => setPaste('ingredients')}>{t('Paste list')}</Button><Button size="sm" icon={<Plus />} onClick={() => set('ingredients', [...r.ingredients, { id: uid('ing'), name: '', quantity: null, unit: 'g' }])}>{t('Add')}</Button></>}>
            {r.ingredients.length === 0 && <Card className="text-[13px] text-muted">{t('No ingredients yet — add them one by one or paste a whole list.')}</Card>}
            <div className="space-y-2">
              {r.ingredients.map((i, idx) => (
                <div key={i.id} className="surface grid grid-cols-[72px_88px_minmax(0,1fr)] items-start gap-2 p-2.5 sm:grid-cols-[72px_88px_minmax(0,1fr)_auto] md:grid-cols-[72px_88px_minmax(0,1fr)_140px_90px_auto]">
                  <NumberInput value={i.quantity} onChange={(v) => updIng(idx, { quantity: v })} placeholder={t('Qty')} min={0} step={0.5} />
                  <Input list="units" value={i.unit} onChange={(e) => updIng(idx, { unit: e.target.value })} placeholder="unit" />
                  <div className="col-span-3 row-start-2 sm:col-span-1 sm:row-start-auto">
                    <Input value={i.name} invalid={!!errors[`ing${idx}`]} onChange={(e) => updIng(idx, { name: e.target.value })} placeholder={t('Ingredient')} />
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <Input value={i.note ?? ''} onChange={(e) => updIng(idx, { note: e.target.value || undefined })} placeholder={t('note (e.g. room temperature)')} className="h-8 text-[12px]" />
                      <Checkbox size={15} checked={!!i.optional} onChange={(v) => updIng(idx, { optional: v || undefined })} label={<span className="text-[12px] text-muted">{t('optional')}</span>} />
                    </div>
                  </div>
                  <div className="hidden md:block">
                    <Input list="groups" value={i.group ?? ''} onChange={(e) => updIng(idx, { group: e.target.value || undefined })} placeholder={t('group (optional)')} />
                    <Select className="mt-1.5 h-8 text-[12px]" value={i.category ?? categorizeIngredient(i.name)} onChange={(e) => updIng(idx, { category: e.target.value as Ingredient['category'] })} options={SHOPPING_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))} />
                  </div>
                  <div className="hidden md:block"><NumberInput value={i.cost ?? null} onChange={(v) => updIng(idx, { cost: v ?? undefined })} placeholder="cost" suffix={profile.currency} min={0} /></div>
                  <div className="col-start-3 row-start-1 flex gap-0.5 justify-self-end sm:col-start-auto sm:row-start-auto sm:justify-self-auto">
                    <IconButton size="xs" variant="ghost" label={t('Move up')} disabled={idx === 0} onClick={() => set('ingredients', moveItem(r.ingredients, idx, idx - 1))}><ArrowUp /></IconButton>
                    <IconButton size="xs" variant="ghost" label={t('Move down')} disabled={idx === r.ingredients.length - 1} onClick={() => set('ingredients', moveItem(r.ingredients, idx, idx + 1))}><ArrowDown /></IconButton>
                    <IconButton size="xs" variant="ghost" label={t('Remove')} onClick={() => set('ingredients', r.ingredients.filter((_, j) => j !== idx))}><Trash2 /></IconButton>
                  </div>
                </div>
              ))}
            </div>
            <datalist id="units">{COMMON_UNITS.map((u) => <option key={u} value={u} />)}</datalist>
            <datalist id="groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
          </Section>

          <Section title={t('Method')} actions={<><Button size="sm" variant="ghost" icon={<ClipboardPaste />} onClick={() => setPaste('steps')}>{t('Paste steps')}</Button><Button size="sm" icon={<Plus />} onClick={() => set('steps', [...r.steps, { id: uid('stp'), text: '' }])}>{t('Add step')}</Button></>}>
            {r.steps.length === 0 && <Card className="text-[13px] text-muted">{t('No steps yet.')}</Card>}
            <div className="space-y-2">
              {r.steps.map((s, idx) => (
                <div key={s.id} className="surface flex gap-3 p-3">
                  <span className="font-display text-[26px] leading-none text-sage">{idx + 1}</span>
                  <div className="min-w-0 flex-1">
                    <Textarea rows={2} value={s.text} onChange={(e) => updStep(idx, { text: e.target.value })} onBlur={() => { if (s.durationMin == null) { const m = extractMinutes(s.text); if (m) updStep(idx, { durationMin: m }) } if (s.tempC == null) { const tt = extractTempC(s.text); if (tt) updStep(idx, { tempC: tt }) } }} placeholder={t('Describe the step')} />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <NumberInput className="w-[150px]" value={s.durationMin ?? null} onChange={(v) => updStep(idx, { durationMin: v ?? undefined })} suffix={t('min timer')} min={0} />
                      <NumberInput className="w-[120px]" value={s.tempC ?? null} onChange={(v) => updStep(idx, { tempC: v ?? undefined })} suffix="°C" min={0} max={300} />
                    </div>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <IconButton size="xs" variant="ghost" label={t('Move up')} disabled={idx === 0} onClick={() => set('steps', moveItem(r.steps, idx, idx - 1))}><ArrowUp /></IconButton>
                    <IconButton size="xs" variant="ghost" label={t('Move down')} disabled={idx === r.steps.length - 1} onClick={() => set('steps', moveItem(r.steps, idx, idx + 1))}><ArrowDown /></IconButton>
                    <IconButton size="xs" variant="ghost" label={t('Remove step')} onClick={() => set('steps', r.steps.filter((_, j) => j !== idx))}><Trash2 /></IconButton>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title={t('Tips, substitutions & notes')}>
            <div className="grid gap-5">
              <Field label={t('Tips')}>
                <div className="space-y-1.5">
                  {r.tips.map((tt, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-lg bg-paper-2 px-3 py-1.5 text-[13px]"><span className="flex-1">{tt}</span><button onClick={() => set('tips', r.tips.filter((_, j) => j !== i))} aria-label={t('Remove tip')}><X className="size-3.5 text-muted" /></button></div>
                  ))}
                  <div className="flex gap-2"><Input value={tipDraft} onChange={(e) => setTipDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && tipDraft.trim()) { set('tips', [...r.tips, tipDraft.trim()]); setTipDraft('') } }} placeholder={t('Add a tip and press Enter')} /><Button onClick={() => { if (tipDraft.trim()) { set('tips', [...r.tips, tipDraft.trim()]); setTipDraft('') } }}>{t('Add')}</Button></div>
                </div>
              </Field>
              <Field label={t('Substitutions')} hint={t('One per line: ingredient: option, option')}>
                <Textarea rows={3} defaultValue={r.substitutions.map((s) => `${s.ingredient}: ${s.options.join(', ')}`).join('\n')} onBlur={(e) => set('substitutions', e.target.value.split('\n').map((l) => l.split(':')).filter((p) => p.length >= 2 && p[0].trim()).map(([a, ...b]) => ({ ingredient: a.trim(), options: b.join(':').split(',').map((x) => x.trim()).filter(Boolean) })))} />
              </Field>
              <Field label={t('Notes')}><Textarea rows={3} value={r.notes} onChange={(e) => set('notes', e.target.value)} placeholder={t('Test notes, what to change next time, filming notes…')} /></Field>
            </div>
          </Section>
        </div>

        <aside className="space-y-5">
          <Card>
            <div className="eyebrow mb-2">{t('Photo')}</div>
            <button onClick={() => setPickCover(true)} className="group relative block w-full overflow-hidden rounded-xl">
              <AssetImage assetId={r.coverAssetId} label={t('No photo')} className="aspect-[4/3]" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/0 font-meta text-[12px] font-semibold text-white opacity-0 transition-all group-hover:bg-black/30 group-hover:opacity-100"><ImagePlus className="mr-1.5 size-4" />{t('Choose photo')}</span>
            </button>
            {r.coverAssetId && <button className="mt-2 font-meta text-[11.5px] text-muted hover:text-ink" onClick={() => set('coverAssetId', undefined)}>{t('Remove photo')}</button>}
          </Card>
          <Card className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('Servings')} error={errors.servings}><NumberInput value={r.servings} onChange={(v) => set('servings', v ?? 1)} min={1} max={100} /></Field>
              <Field label={t('Difficulty')}><Select value={r.difficulty} onChange={(e) => set('difficulty', e.target.value as Recipe['difficulty'])} options={DIFFICULTIES.map((d) => ({ value: d, label: labelize(d) }))} /></Field>
              <Field label={t('Prep (min)')}><NumberInput value={r.prepMin} onChange={(v) => set('prepMin', v ?? 0)} min={0} /></Field>
              <Field label={t('Cook (min)')}><NumberInput value={r.cookMin} onChange={(v) => set('cookMin', v ?? 0)} min={0} /></Field>
              <Field label={t('Rest / chill (min)')}><NumberInput value={r.restMin ?? null} onChange={(v) => set('restMin', v ?? undefined)} min={0} /></Field>
              <Field label={t('Status')}><Select value={r.status} onChange={(e) => set('status', e.target.value as Recipe['status'])} options={RECIPE_STATUSES.map((s) => ({ value: s, label: labelize(s) }))} /></Field>
            </div>
            <Field label={t('Categories')}><ToggleChips value={r.categories} onChange={(v) => set('categories', v)} options={RECIPE_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))} /></Field>
            <Field label={t('Tags')}><ChipInput value={r.tags} onChange={(v) => set('tags', v)} suggestions={['no-bake', 'quick', 'vegetarian', 'christmas', 'summer', 'one-pan', 'gluten-free'].map((x) => t(x))} /></Field>
            <Field label={t('Filming extras cost')} hint={t('Props, backup portions, garnish.')}><NumberInput value={r.filmingCost ?? null} onChange={(v) => set('filmingCost', v ?? undefined)} suffix={profile.currency} min={0} /></Field>
          </Card>
          <Card className="grid gap-3">
            <div className="eyebrow">{t('Nutrition per serving (optional)')}</div>
            <div className="grid grid-cols-2 gap-2">
              {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
                <NumberInput key={k} value={r.nutrition?.[k] ?? null} onChange={(v) => set('nutrition', { ...(r.nutrition ?? {}), [k]: v ?? undefined })} suffix={k === 'kcal' ? 'kcal' : 'g ' + k} min={0} />
              ))}
            </div>
          </Card>
        </aside>
      </div>

      <Modal open={!!paste} onClose={() => setPaste(null)} title={paste === 'ingredients' ? t('Paste ingredients') : t('Paste steps')} description={t('One item per line. Quantities and units are detected automatically (English and Czech).')} footer={<><Button variant="ghost" onClick={() => setPaste(null)}>{t('Cancel')}</Button><Button variant="primary" onClick={applyPaste} disabled={!pasteText.trim()}>{t('Add')}</Button></>}>
        <Textarea rows={10} autoFocus value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder={paste === 'ingredients' ? t('250 g mascarpone\n2 eggs\n1 tbsp sugar') : t('1. Whisk the yolks with sugar.\n2. Fold in the mascarpone.')} />
      </Modal>
      <MediaPicker open={pickCover} onClose={() => setPickCover(false)} kind="image" uploadCategory="photo" defaults={initial ? { recipeId: initial.id } : undefined} title={t('Recipe photo')} onPick={([a]) => a && set('coverAssetId', a.id)} />
    </PageContainer>
  )
}
