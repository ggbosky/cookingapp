import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AlertTriangle, Calculator, FileText, ImagePlus, Plus, Replace, Sparkles, Trash2, Upload, Wand2 } from 'lucide-react'
import { Badge, Button, Card, ChipInput, EmptyState, Field, IconButton, Input, NumberInput, PageContainer, PageHeader, SearchInput, Section, Segmented, Select, Tabs, Textarea } from '@/components/ui'
import { FileDrop, AssetImage } from '@/components/shared/media'
import { RecipePicker, RecipeCover } from '@/components/shared/pickers'
import { SourceBadge } from '@/components/shared/badges'
import { repo, useSettings, useTable } from '@/data/store'
import { DIFFICULTIES, RECIPE_CATEGORIES, type MediaAsset, type PriceEntry, type Recipe } from '@/data/schema'
import { buildContext, useAI, type RecipeBrief, type RecipeDraft } from '@/ai'
import { parseRecipeText, type ParsedRecipe } from '@/lib/parse'
import { costBreakdown } from '@/lib/recipe'
import { suggestSubstitutions } from '@/lib/food'
import { formatIngredientAmount } from '@/lib/units'
import { cn, labelize, matches, minutes, money } from '@/lib/utils'
import { createRecipeFromDraft, emptyRecipe } from '@/services/recipes'
import { getAssetBlob, importFile } from '@/services/media'
import { attempt, confirmDialog, toast } from '@/stores/ui'

type Tab = 'generate' | 'import' | 'costs' | 'substitutions'

export default function RecipeStudio() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) ?? 'generate'
  return (
    <PageContainer wide>
      <PageHeader eyebrow="Create" title="Recipe Studio" description="Develop new recipes, import your own from notes and photos, and keep costs under control." />
      <Tabs
        className="mb-8"
        value={tab}
        onChange={(v) => setParams({ tab: v }, { replace: true })}
        tabs={[
          { value: 'generate', label: 'Generate', icon: <Sparkles className="size-3.5" /> },
          { value: 'import', label: 'Import', icon: <Upload className="size-3.5" /> },
          { value: 'costs', label: 'Cost calculator', icon: <Calculator className="size-3.5" /> },
          { value: 'substitutions', label: 'Substitutions', icon: <Replace className="size-3.5" /> },
        ]}
      />
      {tab === 'generate' && <Generate />}
      {tab === 'import' && <Import />}
      {tab === 'costs' && <Costs />}
      {tab === 'substitutions' && <Substitutions />}
    </PageContainer>
  )
}

/* ───────────────────────── Generate ───────────────────────── */

function Generate() {
  const nav = useNavigate()
  const ai = useAI()
  const profile = useSettings('profile')
  const [brief, setBrief] = useState<RecipeBrief>({ theme: '', mainIngredients: [], category: (profile.contentCategories[0] as RecipeBrief['category']) ?? 'desserts', servings: profile.defaultServings, difficulty: 'easy', style: profile.visualStyle, restrictions: profile.avoidIngredients })
  const [budget, setBudget] = useState<number | null>(null)
  const [maxMin, setMaxMin] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<RecipeDraft | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    if (!brief.theme.trim() && brief.mainIngredients.length === 0) return toast.error('Add a theme or at least one ingredient')
    setBusy(true)
    setError(null)
    try {
      const ctx = await buildContext()
      setDraft(await ai.generateRecipe({ ...brief, budget: budget ?? undefined, maxMinutes: maxMin ?? undefined }, ctx))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const save = () =>
    attempt(async () => {
      if (!draft) return
      const r = await createRecipeFromDraft(draft, { type: ai.isAI ? 'ai' : 'local-engine' }, true)
      toast.success('Draft saved to your library', 'Marked “Needs verification” until you test it.')
      nav(`/recipes/${r.id}`)
    })

  return (
    <div className="grid gap-8 lg:grid-cols-[400px_minmax(0,1fr)]">
      <Card className="h-fit space-y-4">
        <div className="flex items-center justify-between">
          <div className="eyebrow">Brief</div>
          <SourceBadge isAI={ai.isAI} label={ai.isAI ? ai.label : undefined} />
        </div>
        <Field label="Theme or idea"><Input value={brief.theme} onChange={(e) => setBrief({ ...brief, theme: e.target.value })} placeholder="e.g. Christmas dessert without baking" /></Field>
        <Field label="Main ingredients"><ChipInput value={brief.mainIngredients} onChange={(v) => setBrief({ ...brief, mainIngredients: v })} suggestions={profile.favoriteIngredients} placeholder="pistachio, mascarpone…" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category"><Select value={brief.category} onChange={(e) => setBrief({ ...brief, category: e.target.value as RecipeBrief['category'] })} options={RECIPE_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))} /></Field>
          <Field label="Servings"><NumberInput value={brief.servings} onChange={(v) => setBrief({ ...brief, servings: v ?? 1 })} min={1} max={50} /></Field>
          <Field label="Max time"><NumberInput value={maxMin} onChange={setMaxMin} suffix="min" min={5} /></Field>
          <Field label="Budget"><NumberInput value={budget} onChange={setBudget} suffix={profile.currency} min={0} /></Field>
        </div>
        <Field label="Difficulty"><Segmented value={brief.difficulty} onChange={(v) => setBrief({ ...brief, difficulty: v })} options={DIFFICULTIES.map((d) => ({ value: d, label: labelize(d) }))} /></Field>
        <Field label="Restrictions" hint="From your profile; edit for this recipe."><ChipInput value={brief.restrictions} onChange={(v) => setBrief({ ...brief, restrictions: v })} suggestions={['vegetarian', 'vegan', 'gluten-free', 'lactose-free', 'nut-free', 'no eggs']} /></Field>
        <Button variant="primary" className="w-full" icon={<Wand2 />} loading={busy} onClick={run}>{draft ? 'Generate another' : 'Generate recipe'}</Button>
        <p className="text-[11.5px] leading-relaxed text-muted">
          {ai.isAI ? `Sent to ${ai.label}: this brief and your profile preferences. ` : 'Local engine: builds a draft from proven recipe templates on your device. It is not a language model. '}
          Every generated recipe is saved as a draft that needs testing.
        </p>
      </Card>

      <div className="min-w-0">
        {error && <Card className="mb-4 border-rose/30 bg-rose-light text-[13px] text-ink-2"><b>Generation failed.</b> {error}</Card>}
        {!draft ? (
          <EmptyState icon={<Sparkles />} title="Your draft appears here" description="Describe what you want to make. You can edit everything after saving." />
        ) : (
          <Card className="p-7">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <SourceBadge isAI={ai.isAI} label={ai.isAI ? ai.label : undefined} />
              <Badge tone="honey" icon={<AlertTriangle />}>Untested draft</Badge>
            </div>
            <h2 className="display text-[44px] leading-none">{draft.title}</h2>
            <p className="mt-3 max-w-[640px] text-[14.5px] leading-relaxed text-ink-2">{draft.description}</p>
            <div className="mt-4 flex gap-4 font-meta text-[12.5px] text-muted"><span>{draft.servings} servings</span><span>Prep {minutes(draft.prepMin)}</span><span>Cook {minutes(draft.cookMin)}</span>{draft.restMin ? <span>Rest {minutes(draft.restMin)}</span> : null}<span>{labelize(draft.difficulty)}</span></div>
            <div className="mt-7 grid gap-8 md:grid-cols-[260px_minmax(0,1fr)]">
              <div>
                <div className="eyebrow mb-2">Ingredients</div>
                <ul className="divide-y divide-line text-[13.5px]">{draft.ingredients.map((i) => <li key={i.id} className="flex gap-3 py-1.5"><span className="num w-20 shrink-0 font-meta font-semibold text-sage-dark">{formatIngredientAmount(i.quantity, i.unit, profile.units)}</span>{i.name}</li>)}</ul>
              </div>
              <div>
                <div className="eyebrow mb-2">Method</div>
                <ol className="space-y-3 text-[14px] leading-relaxed text-ink-2">{draft.steps.map((s, i) => <li key={s.id} className="flex gap-3"><span className="font-display text-[22px] leading-none text-sage">{i + 1}</span>{s.text}</li>)}</ol>
                {draft.tips.length > 0 && <><div className="eyebrow mt-5 mb-2">Tips</div><ul className="list-disc space-y-1 pl-5 text-[13px] text-ink-2">{draft.tips.map((t, i) => <li key={i}>{t}</li>)}</ul></>}
              </div>
            </div>
            <div className="mt-8 flex flex-wrap gap-2 border-t border-line pt-5">
              <Button variant="primary" onClick={save}>Save draft to library</Button>
              <Button onClick={run} loading={busy}>Regenerate</Button>
              <Button variant="ghost" onClick={() => setDraft(null)}>Discard</Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}

/* ───────────────────────── Import ───────────────────────── */

function Import() {
  const nav = useNavigate()
  const ai = useAI()
  const aiSettings = useSettings('ai')
  const profile = useSettings('profile')
  const [mode, setMode] = useState<'text' | 'photo' | 'manual'>('text')
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState<MediaAsset | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const parsed: ParsedRecipe | null = useMemo(() => (text.trim().length > 10 ? parseRecipeText(text) : null), [text])
  const canAnalyze = ai.isAI && ai.sendsDataExternally && aiSettings.allowImages

  const onPhoto = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    if (!f.type.startsWith('image/')) return toast.error('Please choose an image file')
    const a = await attempt(() => importFile(f, f.name, { category: 'reference', tags: ['recipe-import'] }), 'Could not store photo')
    if (a) setPhoto(a)
  }

  const analyze = async () => {
    if (!photo) return
    setAnalyzing(true)
    try {
      const blob = await getAssetBlob(photo)
      if (!blob) throw new Error('Photo file is missing')
      const res = await ai.analyzeImage(blob, 'Transcribe the recipe in this photo as plain text with a title line, an "Ingredients" section (one per line with quantity and unit) and a "Method" section (numbered steps). Do not invent anything that is not visible.')
      if (!res.supported) toast.info('Not available', res.text)
      else setText(res.text)
    } catch (e) {
      toast.error('Analysis failed', e instanceof Error ? e.message : String(e))
    } finally {
      setAnalyzing(false)
    }
  }

  const create = () =>
    attempt(async () => {
      if (mode === 'manual') {
        const r = await repo.create('recipes', { ...emptyRecipe(profile.defaultServings), title: 'Untitled recipe', source: { type: 'manual' }, history: [{ at: new Date().toISOString(), summary: 'Created' }] })
        return nav(`/recipes/${r.id}/edit`)
      }
      if (!parsed || !parsed.title) return toast.error('Nothing to import yet')
      const src: Recipe['source'] = { type: mode === 'photo' ? 'import-photo' : 'import-text', ref: photo?.id }
      const r = await repo.create('recipes', {
        ...emptyRecipe(parsed.servings ?? profile.defaultServings),
        title: parsed.title,
        prepMin: parsed.prepMin ?? 0,
        cookMin: parsed.cookMin ?? 0,
        ingredients: parsed.ingredients,
        steps: parsed.steps,
        notes: parsed.notes.join('\n'),
        coverAssetId: undefined,
        source: src,
        needsVerification: mode === 'photo' && canAnalyze ? true : undefined,
        history: [{ at: new Date().toISOString(), summary: `Imported from ${mode === 'photo' ? 'photo' : 'text'}` }],
      })
      if (photo) await repo.update('media', photo.id, { recipeId: r.id })
      toast.success('Recipe imported', 'Review it in the editor.')
      nav(`/recipes/${r.id}/edit`)
    })

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="min-w-0 space-y-4">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'text', label: 'Paste text / note', icon: <FileText className="size-3.5" /> }, { value: 'photo', label: 'From a photo', icon: <ImagePlus className="size-3.5" /> }, { value: 'manual', label: 'Write manually', icon: <Plus className="size-3.5" /> }]} />
        {mode === 'manual' ? (
          <Card className="text-[13.5px] text-ink-2">Start with an empty recipe and fill it in with the full editor.<div className="mt-4"><Button variant="primary" onClick={create}>Open empty editor</Button></div></Card>
        ) : (
          <>
            {mode === 'photo' && (
              <Card>
                {!photo ? (
                  <FileDrop accept="image/*" multiple={false} onFiles={onPhoto}>
                    <div className="py-6 text-center"><ImagePlus className="mx-auto mb-2 size-6 text-muted" /><div className="text-[13.5px] font-medium">Drop a photo of a recipe card, cookbook page or handwritten note</div><div className="text-[12px] text-muted">The photo is stored locally in your Media Library.</div></div>
                  </FileDrop>
                ) : (
                  <div className="grid gap-4 md:grid-cols-[200px_minmax(0,1fr)]">
                    <AssetImage asset={photo} className="aspect-[3/4] rounded-xl" />
                    <div className="text-[13px] leading-relaxed text-ink-2">
                      {canAnalyze ? (
                        <>
                          <p>You can transcribe it yourself below, or send <b>this photo</b> to {ai.label} to read it.</p>
                          <Button className="mt-3" variant="accent" icon={<Sparkles />} loading={analyzing} onClick={analyze}>Read photo with {ai.label}</Button>
                          <p className="mt-2 text-[11.5px] text-muted">The image will be uploaded to {ai.label}. Always double-check the result.</p>
                        </>
                      ) : (
                        <p>Automatic text recognition needs a connected AI provider with image sending enabled (Settings → AI). Until then, <b>type the recipe below</b> while looking at the photo — the parser will structure it for you.</p>
                      )}
                      <Button className="mt-3" size="sm" variant="ghost" onClick={() => setPhoto(null)}>Use another photo</Button>
                    </div>
                  </div>
                )}
              </Card>
            )}
            <Field label={mode === 'photo' ? 'Transcription' : 'Recipe text'} hint="Works with English and Czech headings (Ingredients / Suroviny, Method / Postup).">
              <Textarea rows={16} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Pistachio Tiramisu\nServes 6\n\nIngredients\n250 g mascarpone\n200 ml heavy cream\n…\n\nMethod\n1. Whip the cream…'} className="font-mono text-[12.5px]" />
            </Field>
          </>
        )}
      </div>
      {mode !== 'manual' && (
        <div>
          <div className="eyebrow mb-3">Preview</div>
          {!parsed ? (
            <EmptyState compact icon={<FileText />} title="Nothing parsed yet" description="Paste or type a recipe to see how it will be imported." />
          ) : (
            <Card>
              <h3 className="font-display text-[28px] leading-tight">{parsed.title || 'Untitled'}</h3>
              <div className="mt-1 font-meta text-[12px] text-muted">{parsed.servings ? `${parsed.servings} servings · ` : ''}{parsed.ingredients.length} ingredients · {parsed.steps.length} steps</div>
              {parsed.warnings.length > 0 && <div className="mt-3 space-y-1">{parsed.warnings.map((w, i) => <div key={i} className="flex gap-1.5 text-[12px] text-honey"><AlertTriangle className="mt-0.5 size-3 shrink-0" />{w}</div>)}</div>}
              <ul className="mt-4 divide-y divide-line text-[13px]">{parsed.ingredients.slice(0, 14).map((i) => <li key={i.id} className="flex gap-2 py-1"><span className="num w-20 shrink-0 font-meta text-sage-dark">{formatIngredientAmount(i.quantity, i.unit, profile.units)}</span>{i.name}</li>)}</ul>
              {parsed.ingredients.length > 14 && <div className="mt-1 text-[12px] text-muted">+{parsed.ingredients.length - 14} more</div>}
              <ol className="mt-4 list-decimal space-y-1 pl-5 text-[12.5px] text-ink-2">{parsed.steps.slice(0, 5).map((s) => <li key={s.id} className="line-clamp-2">{s.text}</li>)}</ol>
              <Button variant="primary" className="mt-5 w-full" onClick={create} disabled={!parsed.title}>Import & review</Button>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}

/* ───────────────────────── Costs ───────────────────────── */

function Costs() {
  const recipes = useTable('recipes')
  const prices = useTable('prices')
  const profile = useSettings('profile')
  const [pick, setPick] = useState(false)
  const [recipeId, setRecipeId] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [draft, setDraft] = useState<{ name: string; unit: PriceEntry['unit']; price: number | null }>({ name: '', unit: 'kg', price: null })
  const recipe = recipes.find((r) => r.id === recipeId)
  const cur = profile.currency
  const rows = useMemo(() => recipes.filter((r) => r.status !== 'archived').map((r) => ({ r, c: costBreakdown(r, prices) })).sort((a, b) => b.c.perServing - a.c.perServing), [recipes, prices])
  const b = recipe ? costBreakdown(recipe, prices) : null

  const addPrice = async () => {
    if (!draft.name.trim() || draft.price == null || draft.price < 0) return toast.error('Enter an ingredient name and a price')
    const existing = prices.find((p) => p.name.toLowerCase() === draft.name.trim().toLowerCase() && p.unit === draft.unit)
    if (existing) await repo.update('prices', existing.id, { price: draft.price })
    else await repo.create('prices', { name: draft.name.trim().toLowerCase(), unit: draft.unit, price: draft.price })
    setDraft({ name: '', unit: draft.unit, price: null })
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="min-w-0 space-y-8">
        <Section title="Recipe costs" description="Ingredient cost uses per-ingredient prices first, then your price book." actions={<Button size="sm" onClick={() => setPick(true)}>Calculate one recipe</Button>}>
          {rows.length === 0 ? <EmptyState compact title="No recipes yet" /> : (
            <Card padded={false}>
              <table className="w-full text-[13px]">
                <thead className="border-b border-line font-meta text-[11px] tracking-wide text-muted uppercase"><tr><th className="p-3 pl-4 text-left">Recipe</th><th className="p-3 text-right">Total</th><th className="p-3 text-right">Per serving</th><th className="p-3 text-right">Incl. filming</th><th className="p-3 text-right">Coverage</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {rows.map(({ r, c }) => (
                    <tr key={r.id} className={cn('cursor-pointer hover:bg-paper/60', recipeId === r.id && 'bg-paper-2/60')} onClick={() => setRecipeId(r.id)}>
                      <td className="p-3 pl-4"><div className="flex items-center gap-2.5"><RecipeCover recipe={r} className="size-8 shrink-0" />{r.title}</div></td>
                      <td className="num p-3 text-right">{money(c.total, cur)}</td>
                      <td className="num p-3 text-right font-semibold">{money(c.perServing, cur)}</td>
                      <td className="num p-3 text-right">{money(c.withFilming, cur)}</td>
                      <td className="p-3 text-right">{c.complete ? <Badge tone="sage">complete</Badge> : <Badge tone="honey">{c.missing} missing</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </Section>
        {recipe && b && (
          <Section title={recipe.title} description={`${recipe.servings} servings`}>
            <Card padded={false}>
              <ul className="divide-y divide-line text-[13px]">
                {b.lines.map((l) => (
                  <li key={l.ingredient.id} className="flex items-center gap-3 px-4 py-2">
                    <span className="num w-20 font-meta text-muted">{formatIngredientAmount(l.ingredient.quantity, l.ingredient.unit)}</span>
                    <span className="flex-1">{l.ingredient.name}</span>
                    {l.source === 'missing' ? (
                      <button className="font-meta text-[11.5px] text-sage-dark hover:underline" onClick={() => setDraft({ name: l.ingredient.name, unit: ['ml', 'l'].includes(l.ingredient.unit) ? 'l' : ['pc', '', 'clove'].includes(l.ingredient.unit) ? 'pc' : 'kg', price: null })}>Add price →</button>
                    ) : <span className="font-meta text-[11px] text-muted">{l.source === 'manual' ? 'manual' : 'price book'}</span>}
                    <span className="num w-20 text-right">{l.cost != null ? money(l.cost, cur) : '—'}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </Section>
        )}
      </div>
      <Section title="Price book" description={`Your shop prices in ${cur}. Used for every recipe and the shopping list.`}>
        <Card className="mb-3 grid grid-cols-[1fr_76px_100px_auto] gap-2">
          <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Ingredient" onKeyDown={(e) => e.key === 'Enter' && addPrice()} />
          <Select value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value as PriceEntry['unit'] })} options={[{ value: 'kg', label: '/ kg' }, { value: 'l', label: '/ l' }, { value: 'pc', label: '/ pc' }]} />
          <NumberInput value={draft.price} onChange={(v) => setDraft({ ...draft, price: v })} placeholder="Price" min={0} />
          <IconButton label="Add price" variant="primary" onClick={addPrice}><Plus /></IconButton>
        </Card>
        <SearchInput value={q} onChange={setQ} className="mb-2" />
        <Card padded={false} className="max-h-[520px] overflow-y-auto">
          {prices.length === 0 ? <p className="p-4 text-[13px] text-muted">No prices yet.</p> : (
            <ul className="divide-y divide-line text-[13px]">
              {prices.filter((p) => matches(q, p.name)).sort((a, b) => a.name.localeCompare(b.name)).map((p) => (
                <li key={p.id} className="flex items-center gap-2 px-4 py-1.5">
                  <span className="flex-1">{p.name}</span>
                  <NumberInput className="w-[110px]" value={p.price} onChange={(v) => v != null && repo.update('prices', p.id, { price: v })} suffix={`/${p.unit}`} min={0} />
                  <IconButton size="xs" label="Delete price" onClick={async () => { if (await confirmDialog({ title: `Delete price for ${p.name}?`, confirmLabel: 'Delete', tone: 'danger' })) repo.remove('prices', p.id) }}><Trash2 /></IconButton>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Section>
      <RecipePicker open={pick} onClose={() => setPick(false)} onPick={([r]) => r && setRecipeId(r.id)} />
    </div>
  )
}

/* ───────────────────────── Substitutions ───────────────────────── */

function Substitutions() {
  const [q, setQ] = useState('')
  const recipes = useTable('recipes')
  const opts = q.trim() ? suggestSubstitutions(q) : []
  const own = recipes.flatMap((r) => r.substitutions.map((s) => ({ ...s, recipe: r }))).filter((s) => !q || matches(q, s.ingredient))
  return (
    <div className="grid max-w-[900px] gap-8 md:grid-cols-2">
      <div>
        <Field label="Ingredient to replace"><SearchInput value={q} onChange={setQ} placeholder="e.g. mascarpone, eggs, butter" autoFocus /></Field>
        <div className="mt-4">
          {!q.trim() ? <p className="text-[13px] text-muted">Type an ingredient to see common substitutes.</p> : opts.length === 0 ? <p className="text-[13px] text-muted">No general substitutes known for “{q}”. Check your own notes on the right.</p> : (
            <Card>
              <div className="eyebrow mb-2">Common substitutes</div>
              <ul className="space-y-2 text-[14px]">{opts.map((o) => <li key={o} className="flex gap-2"><Replace className="mt-1 size-3.5 text-sage" />{o}</li>)}</ul>
              <p className="mt-3 text-[11.5px] text-muted">General kitchen knowledge — texture and taste will change; test before filming.</p>
            </Card>
          )}
        </div>
      </div>
      <div>
        <div className="eyebrow mb-3">From your recipes</div>
        {own.length === 0 ? <p className="text-[13px] text-muted">No saved substitutions yet. Add them in the recipe editor.</p> : (
          <div className="space-y-2">{own.map((s, i) => <Card key={i}><div className="text-[13.5px]"><b>{s.ingredient}</b> → {s.options.join(' · ')}</div><div className="mt-1 font-meta text-[11.5px] text-muted">{s.recipe.title}</div></Card>)}</div>
        )}
      </div>
    </div>
  )
}
