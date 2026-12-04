import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { AlertTriangle, BookOpen, Check, Copy, Download, PackagePlus, Plus, Printer, Trash2, Archive } from 'lucide-react'
import { Badge, Button, Card, Checkbox, EmptyState, Field, IconButton, Input, Modal, NumberInput, PageContainer, PageHeader, SearchInput, Select, Tabs } from '@/components/ui'
import { RecipePicker } from '@/components/shared/pickers'
import { DemoBadge } from '@/components/shared/badges'
import { repo, useSettings, useTable } from '@/data/store'
import { SHOPPING_CATEGORIES, type InventoryItem, type Recipe, type ShoppingItem } from '@/data/schema'
import { categorizeIngredient } from '@/lib/food'
import { shoppingListText } from '@/lib/shopping'
import { formatIngredientAmount, parseQuantity } from '@/lib/units'
import { cn, copyText, downloadText, labelize, matches, money, sum } from '@/lib/utils'
import { daysUntil, fmtDate } from '@/lib/dates'
import { addToShoppingList } from '@/services/recipes'
import { attempt, confirmDialog, toast } from '@/stores/ui'

export default function Shopping() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as 'list' | 'pantry') ?? 'list'
  const inventory = useTable('inventory')
  const expiring = inventory.filter((i) => i.expiresAt && daysUntil(i.expiresAt) <= 2).length
  return (
    <PageContainer>
      <PageHeader eyebrow="Organize" title="Shopping List" description="One merged list for every recipe you’re about to film — minus what’s already in your pantry." />
      <Tabs className="mb-6" value={tab} onChange={(v) => setParams(v === 'list' ? {} : { tab: v }, { replace: true })} tabs={[{ value: 'list', label: 'Shopping list' }, { value: 'pantry', label: 'Pantry & fridge', count: expiring || undefined }]} />
      {tab === 'list' ? <List /> : <Pantry />}
    </PageContainer>
  )
}

function List() {
  const items = useTable('shopping')
  const recipes = useTable('recipes')
  const profile = useSettings('profile')
  const [pick, setPick] = useState(false)
  const [subtract, setSubtract] = useState(true)
  const [draft, setDraft] = useState('')
  const [hideChecked, setHideChecked] = useState(false)
  const fmt = (q: number | null, u: string) => formatIngredientAmount(q, u, profile.units)
  const grouped = useMemo(() => SHOPPING_CATEGORIES.map((c) => ({ c, list: items.filter((i) => i.category === c && (!hideChecked || !i.checked)).sort((a, b) => Number(a.checked) - Number(b.checked) || a.name.localeCompare(b.name)) })).filter((g) => g.list.length), [items, hideChecked])
  const open = items.filter((i) => !i.checked)
  const est = sum(open.map((i) => i.estCost ?? 0))
  const missing = open.filter((i) => i.estCost == null).length

  const addManual = async () => {
    const t = draft.trim()
    if (!t) return
    const m = t.match(/^([\d.,/½¼¾]+)\s*([a-zA-Zčšžýáíéúů]+)?\s+(.+)$/)
    const quantity = m ? parseQuantity(m[1]) : null
    const name = m ? m[3] : t
    await repo.create('shopping', { name, quantity, unit: m?.[2] ?? '', category: categorizeIngredient(name), checked: false, recipeIds: [], manual: true })
    setDraft('')
  }
  const fromRecipes = (rs: Recipe[]) => attempt(async () => {
    const res = await addToShoppingList(rs.map((recipe) => ({ recipe, servings: recipe.servings })), subtract)
    toast.success('Shopping list updated', `${res.added} added, ${res.merged} merged${subtract ? ' · pantry stock subtracted' : ''}`)
  })
  const moveCheckedToPantry = async () => {
    const checked = items.filter((i) => i.checked)
    if (!checked.length) return
    for (const i of checked) await repo.create('inventory', { name: i.name, quantity: i.quantity, unit: i.unit, category: i.category, note: '' })
    await repo.bulkRemove('shopping', checked.map((i) => i.id))
    toast.success(`${checked.length} items moved to pantry`)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        <Card className="mb-5 flex gap-2 !p-3">
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addManual()} placeholder="Add item, e.g. “2 lemons” or “500 g strawberries”" />
          <Button icon={<Plus />} onClick={addManual}>Add</Button>
        </Card>
        {items.length === 0 ? (
          <EmptyState icon={<BookOpen />} title="Your list is empty" description="Add ingredients from recipes — amounts are merged and converted, and what’s in your pantry is subtracted." action={<Button variant="primary" onClick={() => setPick(true)}>Add from recipes</Button>} />
        ) : (
          <div className="space-y-6">
            {grouped.map(({ c, list }) => (
              <section key={c}>
                <div className="mb-2 flex items-center justify-between"><h3 className="eyebrow">{labelize(c)}</h3><span className="font-meta text-[11px] text-muted">{list.filter((i) => !i.checked).length} left</span></div>
                <Card padded={false}>
                  <ul className="divide-y divide-line">
                    {list.map((i) => <Row key={i.id} i={i} fmt={fmt} recipes={recipes} currency={profile.currency} />)}
                  </ul>
                </Card>
              </section>
            ))}
          </div>
        )}
      </div>
      <aside className="space-y-4">
        <Card>
          <div className="eyebrow">Estimated cost</div>
          <div className="num mt-1 font-display text-[34px] leading-none">{money(est, profile.currency)}</div>
          <div className="mt-1.5 font-meta text-[11.5px] text-muted">{open.length} items to buy{missing ? ` · ${missing} without price` : ''}</div>
        </Card>
        <Card className="grid gap-2">
          <Button variant="primary" icon={<BookOpen />} onClick={() => setPick(true)}>Add from recipes</Button>
          <Checkbox checked={subtract} onChange={setSubtract} label="Subtract pantry stock" />
          <div className="my-1 border-t border-line" />
          <Checkbox checked={hideChecked} onChange={setHideChecked} label="Hide bought items" />
          <Button icon={<Copy />} disabled={!items.length} onClick={async () => { await copyText(shoppingListText(items, fmt)); toast.success('List copied — paste it into Notes or a message') }}>Copy as text</Button>
          <Button icon={<Download />} disabled={!items.length} onClick={() => downloadText(shoppingListText(items, fmt), 'shopping-list.txt')}>Download .txt</Button>
          <Button icon={<Printer />} disabled={!items.length} onClick={() => window.print()}>Print</Button>
          <Button icon={<PackagePlus />} disabled={!items.some((i) => i.checked)} onClick={moveCheckedToPantry}>Move bought to pantry</Button>
          <Button variant="ghost" icon={<Trash2 />} disabled={!items.some((i) => i.checked)} onClick={async () => { const ids = items.filter((i) => i.checked).map((i) => i.id); if (await confirmDialog({ title: `Remove ${ids.length} bought items?`, confirmLabel: 'Remove', tone: 'danger' })) repo.bulkRemove('shopping', ids) }}>Clear bought</Button>
          <Button variant="ghost" icon={<Trash2 />} disabled={!items.length} onClick={async () => { if (await confirmDialog({ title: 'Clear the whole list?', confirmLabel: 'Clear list', tone: 'danger' })) repo.bulkRemove('shopping', items.map((i) => i.id)) }}>Clear all</Button>
        </Card>
      </aside>
      <RecipePicker open={pick} onClose={() => setPick(false)} multiple onPick={fromRecipes} title="Add ingredients from recipes" confirmLabel="Add to list" />
    </div>
  )
}

function Row({ i, fmt, recipes, currency }: { i: ShoppingItem; fmt: (q: number | null, u: string) => string; recipes: Recipe[]; currency: string }) {
  const from = i.recipeIds.map((id) => recipes.find((r) => r.id === id)?.title).filter(Boolean)
  return (
    <li className="group flex items-center gap-3 px-4 py-2.5">
      <Checkbox checked={i.checked} onChange={(v) => repo.update('shopping', i.id, { checked: v })} />
      <div className="min-w-0 flex-1">
        <div className={cn('text-[14px]', i.checked && 'text-faint line-through')}><span className="num mr-2 font-meta font-semibold text-sage-dark">{fmt(i.quantity, i.unit)}</span>{i.name}{i.isDemo && <DemoBadge className="ml-2" />}</div>
        {(from.length > 0 || i.note) && <div className="truncate font-meta text-[11px] text-muted">{from.join(', ')}{i.note ? ` · ${i.note}` : ''}</div>}
      </div>
      {i.estCost != null && <span className="num font-meta text-[12px] text-muted">{money(i.estCost, currency)}</span>}
      <Select className="hidden h-8 w-[120px] text-[12px] md:block" value={i.category} onChange={(e) => repo.update('shopping', i.id, { category: e.target.value as ShoppingItem['category'] })} options={SHOPPING_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))} />
      <IconButton size="xs" label="Remove" className="opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => repo.remove('shopping', i.id)}><Trash2 /></IconButton>
    </li>
  )
}

function Pantry() {
  const inv = useTable('inventory')
  const profile = useSettings('profile')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Partial<InventoryItem> | null>(null)
  const list = inv.filter((i) => matches(q, i.name, i.note)).sort((a, b) => (a.expiresAt ?? '9999').localeCompare(b.expiresAt ?? '9999') || a.name.localeCompare(b.name))
  const save = async () => {
    if (!edit?.name?.trim()) return toast.error('Name is required')
    const data = { name: edit.name.trim(), quantity: edit.quantity ?? null, unit: edit.unit ?? '', expiresAt: edit.expiresAt || undefined, category: edit.category ?? categorizeIngredient(edit.name), note: edit.note ?? '' }
    if (edit.id) await repo.update('inventory', edit.id, data)
    else await repo.create('inventory', data)
    setEdit(null)
  }
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <SearchInput value={q} onChange={setQ} className="w-full md:w-[260px]" />
        <p className="text-[12.5px] text-muted">Stock is subtracted when you add recipes to the shopping list.</p>
        <Button className="ml-auto" variant="primary" icon={<Plus />} onClick={() => setEdit({ unit: 'g' })}>Add item</Button>
      </div>
      {inv.length === 0 ? <EmptyState icon={<Archive />} title="Pantry is empty" description="Track what you have and when it expires — you’ll get a reminder 2 days before." action={<Button variant="primary" onClick={() => setEdit({ unit: 'g' })}>Add item</Button>} /> : (
        <Card padded={false}>
          <ul className="divide-y divide-line">
            {list.map((i) => {
              const d = i.expiresAt ? daysUntil(i.expiresAt) : undefined
              return (
                <li key={i.id} className="group flex items-center gap-3 px-4 py-2.5">
                  <button className="min-w-0 flex-1 text-left" onClick={() => setEdit(i)}>
                    <div className="text-[14px]"><span className="num mr-2 font-meta font-semibold text-sage-dark">{formatIngredientAmount(i.quantity, i.unit, profile.units)}</span>{i.name}{i.isDemo && <DemoBadge className="ml-2" />}</div>
                    <div className="font-meta text-[11px] text-muted">{labelize(i.category)}{i.note ? ` · ${i.note}` : ''}</div>
                  </button>
                  {d != null && (d < 0 ? <Badge tone="rose" icon={<AlertTriangle />}>Expired {fmtDate(i.expiresAt, 'd MMM')}</Badge> : d <= 2 ? <Badge tone="honey" icon={<AlertTriangle />}>{d === 0 ? 'Expires today' : `Expires in ${d} day${d > 1 ? 's' : ''}`}</Badge> : <span className="font-meta text-[11.5px] text-muted">until {fmtDate(i.expiresAt, 'd MMM')}</span>)}
                  <IconButton size="xs" label="Used up" className="opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => repo.remove('inventory', i.id)}><Check /></IconButton>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit pantry item' : 'Add to pantry'} footer={<div className="flex w-full justify-between">{edit?.id ? <Button variant="ghost" icon={<Trash2 />} onClick={async () => { await repo.remove('inventory', edit.id!); setEdit(null) }}>Remove</Button> : <span />}<div className="flex gap-2"><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button variant="primary" onClick={save}>Save</Button></div></div>}>
        {edit && (
          <div className="grid gap-4">
            <Field label="Ingredient" required><Input autoFocus value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Quantity"><NumberInput value={edit.quantity ?? null} onChange={(v) => setEdit({ ...edit, quantity: v })} min={0} /></Field>
              <Field label="Unit"><Input value={edit.unit ?? ''} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} /></Field>
              <Field label="Expires"><Input type="date" value={edit.expiresAt ?? ''} onChange={(e) => setEdit({ ...edit, expiresAt: e.target.value })} /></Field>
            </div>
            <Field label="Category"><Select value={edit.category ?? categorizeIngredient(edit.name ?? '')} onChange={(e) => setEdit({ ...edit, category: e.target.value as InventoryItem['category'] })} options={SHOPPING_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))} /></Field>
            <Field label="Note"><Input value={edit.note ?? ''} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
          </div>
        )}
      </Modal>
    </div>
  )
}
