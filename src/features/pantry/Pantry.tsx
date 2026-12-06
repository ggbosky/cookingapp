import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AlertTriangle, BookOpen, ChevronDown, ChevronUp, Plus, Refrigerator, ShoppingBasket, Sparkles, Wand2, X } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Input, NumberInput, PageContainer, PageHeader, Section, Segmented, Switch } from '@/components/ui'
import { SourceBadge } from '@/components/shared/badges'
import { RecipeCover } from '@/components/shared/pickers'
import { Emoji } from '@/components/shared/Emoji'
import { repo, useSettings, useTable } from '@/data/store'
import type { InventoryItem, ShoppingCategory } from '@/data/schema'
import { buildContext, useAI, type RecipeDraft } from '@/ai'
import { composeFromPantry, matchLibrary, toHaveItems, type PantryIdea, type PantryKind } from '@/ai/local/pantry'
import { PANTRY_CATALOG, findPantryEntry, ingredientEmoji, pantryName, type PantryEntry } from '@/lib/pantry'
import { categorizeIngredient } from '@/lib/food'
import { daysUntil } from '@/lib/dates'
import { formatIngredientAmount } from '@/lib/units'
import { cn, labelize, minutes, normalize } from '@/lib/utils'
import { createRecipeFromDraft } from '@/services/recipes'
import { attempt, toast } from '@/stores/ui'
import { t, tn } from '@/i18n'

const GROUPS: Array<{ label: string; cats: ShoppingCategory[] }> = [
  { label: t('Vegetables & herbs'), cats: ['vegetables'] },
  { label: t('Fruit'), cats: ['fruits'] },
  { label: t('Dairy & eggs'), cats: ['dairy'] },
  { label: t('Meat & fish'), cats: ['meat', 'other'] },
  { label: t('Pantry & bakery'), cats: ['dry-goods', 'bakery', 'spices'] },
]

export default function Pantry() {
  const inventory = useTable('inventory')
  const recipes = useTable('recipes')
  const profile = useSettings('profile')
  const [servings, setServings] = useState<number | null>(profile.defaultServings)
  const [kind, setKind] = useState<PantryKind>('any')
  const [staples, setStaples] = useState(true)
  const [showAll, setShowAll] = useState(false)
  const [draftName, setDraftName] = useState('')

  const have = useMemo(() => toHaveItems(inventory.map((i) => ({ name: i.name, expiresInDays: i.expiresAt ? daysUntil(i.expiresAt) : undefined }))), [inventory])
  const haveIds = useMemo(() => new Set(have.map((h) => h.entry?.id).filter(Boolean) as string[]), [have])
  const ideas = useMemo(() => composeFromPantry(have, { servings: servings || 2, kind, staples }), [have, servings, kind, staples])
  const library = useMemo(() => matchLibrary(have, recipes, staples).slice(0, 6), [have, recipes, staples])

  const addName = async (raw: string) => {
    const name = raw.trim()
    if (!name) return
    if (inventory.some((i) => normalize(i.name) === normalize(name))) return toast.info(t('Already in your pantry'))
    const entry = findPantryEntry(name)
    await attempt(() => repo.create('inventory', { name, quantity: null, unit: '', category: entry?.category ?? categorizeIngredient(name), note: '' }), t('Could not save'))
  }
  const toggle = async (e: PantryEntry) => {
    const own = inventory.filter((i) => findPantryEntry(i.name)?.id === e.id)
    if (own.length) await attempt(async () => { await repo.bulkRemove('inventory', own.map((i) => i.id)) }, t('Could not save'))
    else await attempt(() => repo.create('inventory', { name: pantryName(e), quantity: null, unit: '', category: e.category, note: '' }), t('Could not save'))
  }

  return (
    <PageContainer wide>
      <PageHeader
        eyebrow={t('Create')}
        title={t('What’s at home')}
        description={t('Tap what you have in the fridge and cupboard. Cookflow suggests recipes from your library and composes new drafts from it — offline, from your own pantry.')}
      />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        {/* ───── What I have ───── */}
        <div className="min-w-0 space-y-6">
          <Card className="space-y-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[15px] font-semibold">{t('In my kitchen')}</h2>
              <span className="font-meta text-[12px] text-muted">{tn(inventory.length, '{n} item', '{n} items')}</span>
            </div>
            <form
              className="flex gap-2"
              onSubmit={(ev) => {
                ev.preventDefault()
                void addName(draftName)
                setDraftName('')
              }}
            >
              <Input value={draftName} onChange={(ev) => setDraftName(ev.target.value)} placeholder={t('Add anything, e.g. “leftover rice”')} leading={<Emoji className="text-[16px]">{draftName ? ingredientEmoji(draftName) : '🧺'}</Emoji>} aria-label={t('Add an ingredient')} />
              <Button type="submit" icon={<Plus />} disabled={!draftName.trim()}>{t('Add')}</Button>
            </form>
            {inventory.length === 0 ? (
              <p className="text-[13px] leading-relaxed text-muted">{t('Nothing here yet. Tap the ingredients below or type your own.')}</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {inventory.map((i) => <PantryChip key={i.id} item={i} />)}
              </ul>
            )}
            <p className="text-[11.5px] leading-relaxed text-muted">{t('This is the same list as Shopping → Pantry & fridge, so expiry reminders and the shopping list use it too.')}</p>
          </Card>

          <Card className="space-y-5">
            <h2 className="text-[15px] font-semibold">{t('Quick pick')}</h2>
            {GROUPS.map((g) => {
              const items = PANTRY_CATALOG.filter((e) => g.cats.includes(e.category) && (showAll || e.common || haveIds.has(e.id)))
              if (!items.length) return null
              return (
                <div key={g.label}>
                  <div className="eyebrow mb-2">{g.label}</div>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                    {items.map((e) => {
                      const on = haveIds.has(e.id)
                      return (
                        <button
                          key={e.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => void toggle(e)}
                          className={cn('flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-center transition', on ? 'border-ink bg-white shadow-[0_1px_0_rgba(0,0,0,0.04)]' : 'border-line bg-paper hover:border-line-strong hover:bg-white')}
                        >
                          <Emoji className={cn('text-[26px] transition', !on && 'opacity-80 grayscale-[35%]')}>{e.emoji}</Emoji>
                          <span className={cn('text-[11.5px] leading-tight', on ? 'font-semibold text-ink' : 'text-ink-2')}>{pantryName(e)}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
            <Button variant="ghost" size="sm" icon={showAll ? <ChevronUp /> : <ChevronDown />} onClick={() => setShowAll((v) => !v)}>{showAll ? t('Show fewer') : t('Show more ingredients')}</Button>
          </Card>

          <Card className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label={t('Servings')}><NumberInput value={servings} onChange={setServings} min={1} max={20} /></Field>
              <Field label={t('Type')}>
                <Segmented size="sm" value={kind} onChange={setKind} options={[{ value: 'any', label: t('Any') }, { value: 'savory', label: t('Savoury') }, { value: 'sweet', label: t('Sweet') }]} />
              </Field>
            </div>
            <Switch checked={staples} onChange={setStaples} label={t('I always have salt, pepper and oil')} />
          </Card>
        </div>

        {/* ───── Results ───── */}
        <div className="min-w-0 space-y-10">
          {inventory.length === 0 ? (
            <EmptyState icon={<Refrigerator />} title={t('What do you have at home?')} description={t('Pick a few ingredients on the left — eggs, an onion, some cheese — and recipe ideas appear here.')} />
          ) : (
            <>
              <Section title={t('Cook from what you have')} description={t('Composed by the rule-based local engine from proven base recipes. Not AI — taste and adjust.')}>
                {ideas.length === 0 ? (
                  <Card className="text-[13.5px] leading-relaxed text-ink-2">{t('Not enough to build a recipe yet. Add a base such as eggs, pasta, rice, potatoes, bread, flour or oats.')}</Card>
                ) : (
                  <div className="space-y-4">{ideas.map((idea) => <IdeaCard key={idea.formula} idea={idea} units={profile.units} />)}</div>
                )}
              </Section>
              <AskAI names={inventory.map((i) => i.name)} servings={servings || 2} />
              <Section title={t('From your library')} description={t('Recipes you already have where at least half of the ingredients are at home.')}>
                {library.length === 0 ? (
                  <Card className="text-[13.5px] text-muted">{t('No recipe in your library matches yet.')}</Card>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {library.map((m) => (
                      <Card key={m.recipe.id} className="flex gap-4">
                        <Link to={`/recipes/${m.recipe.id}`} className="shrink-0"><RecipeCover recipe={m.recipe} className="size-20 rounded-xl" /></Link>
                        <div className="min-w-0 flex-1">
                          <Link to={`/recipes/${m.recipe.id}`} className="block truncate text-[14px] font-semibold hover:underline">{m.recipe.title}</Link>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-2"><div className="h-full rounded-full bg-sage" style={{ width: `${Math.round(m.coverage * 100)}%` }} /></div>
                          <div className="mt-1 font-meta text-[11.5px] text-muted">{t('{percent} % of ingredients at home', { percent: Math.round(m.coverage * 100) })}</div>
                          {m.missing.length > 0 && <div className="mt-1.5 text-[12px] text-ink-2"><span className="text-muted">{t('Missing:')}</span> {m.missing.slice(0, 5).join(', ')}{m.missing.length > 5 ? '…' : ''}</div>}
                          {m.missing.length > 0 && <Button size="sm" variant="ghost" className="mt-1 -ml-2" icon={<ShoppingBasket />} onClick={() => void addMissing(m.missing, m.recipe.id)}>{t('Add missing to shopping list')}</Button>}
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </Section>
            </>
          )}
        </div>
      </div>
    </PageContainer>
  )
}

function PantryChip({ item }: { item: InventoryItem }) {
  const d = item.expiresAt ? daysUntil(item.expiresAt) : undefined
  return (
    <li className={cn('inline-flex h-8 items-center gap-1.5 rounded-full border bg-white pr-1 pl-2.5 text-[12.5px]', d != null && d <= 2 ? 'border-honey/60' : 'border-line')}>
      <Emoji className="text-[15px]">{ingredientEmoji(item.name, item.category)}</Emoji>
      <span className="font-medium">{item.name}</span>
      {item.quantity != null && <span className="font-meta text-[11px] text-muted">{formatIngredientAmount(item.quantity, item.unit)}</span>}
      {d != null && d <= 2 && <span className="font-meta text-[11px] text-honey-dark">{d < 0 ? t('expired') : d === 0 ? t('today') : tn(d, '{n} day', '{n} days')}</span>}
      <button type="button" onClick={() => void attempt(() => repo.remove('inventory', item.id), t('Could not save'))} className="rounded-full p-1 text-muted hover:bg-paper-2 hover:text-ink" aria-label={t('Remove {item}', { item: item.name })}><X className="size-3" /></button>
    </li>
  )
}

async function addMissing(names: string[], recipeId?: string) {
  await attempt(async () => {
    for (const name of names) await repo.create('shopping', { name, quantity: null, unit: '', category: categorizeIngredient(name), checked: false, recipeIds: recipeId ? [recipeId] : [], manual: !recipeId })
    toast.success(tn(names.length, '{n} item added to the shopping list', '{n} items added to the shopping list'))
  }, t('Could not save'))
}

function IdeaCard({ idea, units }: { idea: PantryIdea; units: 'metric' | 'us' }) {
  const [open, setOpen] = useState(false)
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <SourceBadge isAI={false} />
            {idea.rescues.length > 0 && <Badge tone="honey">{t('Uses up: {items}', { items: idea.rescues.join(', ') })}</Badge>}
          </div>
          <h3 className="display text-[26px] leading-tight">{idea.draft.title}</h3>
          <p className="mt-1 text-[13.5px] text-ink-2">{idea.draft.description}</p>
        </div>
        <div className="font-meta text-[12px] text-muted">{minutes(idea.draft.prepMin + idea.draft.cookMin)} · {t('{servings} servings', { servings: idea.draft.servings })}</div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" aria-label={t('From your kitchen')}>
        {idea.used.map((n) => <span key={n} className="inline-flex h-7 items-center gap-1 rounded-full bg-sage-light/70 px-2.5 text-[12px] text-ink"><Emoji className="text-[14px]">{ingredientEmoji(n)}</Emoji>{n}</span>)}
        {idea.missing.map((n) => <span key={n} className="inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-line-strong px-2.5 text-[12px] text-muted"><Emoji className="text-[14px] opacity-60">{ingredientEmoji(n)}</Emoji>{t('buy: {name}', { name: n })}</span>)}
      </div>
      {open && <DraftBody draft={idea.draft} units={units} />}
      <DraftActions draft={idea.draft} isAI={false} missing={idea.missing} open={open} onToggle={() => setOpen((v) => !v)} />
    </Card>
  )
}

function DraftBody({ draft, units }: { draft: RecipeDraft; units: 'metric' | 'us' }) {
  return (
    <div className="mt-5 grid gap-6 border-t border-line pt-5 md:grid-cols-[220px_minmax(0,1fr)]">
      <div>
        <div className="eyebrow mb-2">{t('Ingredients')}</div>
        <ul className="divide-y divide-line text-[13px]">
          {draft.ingredients.map((i) => (
            <li key={i.id} className="flex gap-2 py-1.5">
              <Emoji className="w-5 shrink-0 text-center text-[14px]">{ingredientEmoji(i.name, i.category)}</Emoji>
              <span className="num w-16 shrink-0 font-meta font-semibold text-sage-dark">{formatIngredientAmount(i.quantity, i.unit, units)}</span>
              <span className="min-w-0">{i.name}{i.note ? <span className="text-muted">, {i.note}</span> : null}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <div className="eyebrow mb-2">{t('Method')}</div>
        <ol className="space-y-2.5 text-[13.5px] leading-relaxed text-ink-2">{draft.steps.map((s, i) => <li key={s.id} className="flex gap-3"><span className="font-display text-[20px] leading-none text-sage">{i + 1}</span>{s.text}</li>)}</ol>
        {draft.tips.length > 0 && <p className="mt-4 text-[12.5px] text-muted"><b className="font-semibold text-ink-2">{t('Tip:')}</b> {draft.tips[0]}</p>}
      </div>
    </div>
  )
}

function DraftActions({ draft, isAI, missing, open, onToggle }: { draft: RecipeDraft; isAI: boolean; missing: string[]; open: boolean; onToggle: () => void }) {
  const nav = useNavigate()
  const save = () =>
    attempt(async () => {
      const r = await createRecipeFromDraft(draft, { type: isAI ? 'ai' : 'local-engine' }, true)
      toast.success(t('Draft saved to your library'), t('Marked “Needs verification” until you test it.'))
      nav(`/recipes/${r.id}`)
    }, t('Could not save'))
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <Button variant="primary" size="sm" icon={<BookOpen />} onClick={() => void save()}>{t('Save as draft')}</Button>
      <Button size="sm" icon={open ? <ChevronUp /> : <ChevronDown />} onClick={onToggle}>{open ? t('Hide recipe') : t('Show recipe')}</Button>
      {missing.length > 0 && <Button size="sm" variant="ghost" icon={<ShoppingBasket />} onClick={() => void addMissing(missing)}>{t('Add missing to shopping list')}</Button>}
    </div>
  )
}

/** Optional: ask the connected AI provider. Only shown when one is active; nothing is sent otherwise. */
function AskAI({ names, servings }: { names: string[]; servings: number }) {
  const ai = useAI()
  const profile = useSettings('profile')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<RecipeDraft | null>(null)
  const [open, setOpen] = useState(true)
  if (!ai.isAI) return null
  const run = async () => {
    setBusy(true)
    try {
      const ctx = await buildContext()
      const d = await ai.generateRecipe(
        {
          theme: t('A recipe that uses mainly these ingredients I have at home: {items}. Only add basic staples (salt, pepper, oil, water) unless something essential is missing — then name it.', { items: names.join(', ') }),
          mainIngredients: names.slice(0, 12),
          category: (profile.contentCategories[0] as RecipeDraft['categories'][number]) ?? 'dinner',
          servings,
          difficulty: 'easy',
          style: profile.visualStyle,
          restrictions: profile.avoidIngredients,
        },
        ctx,
      )
      setDraft(d)
      setOpen(true)
    } catch (e) {
      toast.error(t('Generation failed.'), e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Section title={t('Ask {provider}', { provider: ai.label })} description={t('Sends your ingredient list and profile preferences to {provider}.', { provider: ai.label })}>
      {!draft ? (
        <Button icon={<Wand2 />} loading={busy} onClick={() => void run()}>{t('Suggest a recipe with AI')}</Button>
      ) : (
        <Card className="p-5">
          <div className="mb-2 flex flex-wrap items-center gap-1.5"><SourceBadge isAI label={ai.label} /><Badge tone="honey" icon={<AlertTriangle />}>{t('Untested draft')}</Badge></div>
          <h3 className="display text-[26px] leading-tight">{draft.title}</h3>
          <p className="mt-1 text-[13.5px] text-ink-2">{draft.description}</p>
          <div className="mt-2 font-meta text-[12px] text-muted">{draft.categories.map(labelize).join(' · ')}</div>
          {open && <DraftBody draft={draft} units={profile.units} />}
          <DraftActions draft={draft} isAI missing={[]} open={open} onToggle={() => setOpen((v) => !v)} />
          <Button className="mt-2" size="sm" variant="ghost" icon={<Sparkles />} loading={busy} onClick={() => void run()}>{t('Suggest another')}</Button>
        </Card>
      )}
    </Section>
  )
}
