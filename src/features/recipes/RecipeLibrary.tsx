import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { BookOpen, FolderPlus, Heart, LayoutGrid, List, MoreHorizontal, Pencil, Plus, Sparkles, Trash2, Upload } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Input, Menu, Modal, PageContainer, PageHeader, SearchInput, Segmented, Select, Tabs, Textarea } from '@/components/ui'
import { RecipePicker, RecipeCover } from '@/components/shared/pickers'
import { DemoBadge } from '@/components/shared/badges'
import { repo, useLoaded, useTable } from '@/data/store'
import { RECIPE_CATEGORIES, RECIPE_STATUSES, type RecipeCollection } from '@/data/schema'
import { totalMinutes } from '@/lib/recipe'
import { cn, labelize, matches, minutes } from '@/lib/utils'
import { confirmDialog, toast } from '@/stores/ui'
import { RecipeCard, RECIPE_STATUS_TONE } from './shared'

type Sort = 'updated' | 'title' | 'time' | 'created'

export default function RecipeLibrary() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const recipes = useTable('recipes')
  const reels = useTable('reels')
  const collections = useTable('collections')
  const loaded = useLoaded('recipes')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string>('all')
  const [status, setStatus] = useState<string>('active')
  const [sort, setSort] = useState<Sort>('updated')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [favOnly, setFavOnly] = useState(false)
  const tab = (params.get('tab') as 'recipes' | 'collections') ?? 'recipes'
  const colId = params.get('collection')
  const [editCol, setEditCol] = useState<Partial<RecipeCollection> | null>(null)
  const [pickFor, setPickFor] = useState<RecipeCollection | null>(null)

  const activeCol = collections.find((c) => c.id === colId)
  const list = useMemo(() => {
    let l = recipes.filter((r) => matches(q, r.title, r.description, r.tags, r.ingredients.map((i) => i.name)))
    if (cat !== 'all') l = l.filter((r) => r.categories.includes(cat as any))
    if (status === 'active') l = l.filter((r) => r.status !== 'archived')
    else if (status !== 'all') l = l.filter((r) => r.status === status)
    if (favOnly) l = l.filter((r) => r.favorite)
    if (activeCol) l = l.filter((r) => activeCol.recipeIds.includes(r.id))
    const by: Record<Sort, (a: (typeof l)[number], b: (typeof l)[number]) => number> = {
      updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
      created: (a, b) => b.createdAt.localeCompare(a.createdAt),
      title: (a, b) => a.title.localeCompare(b.title),
      time: (a, b) => totalMinutes(a) - totalMinutes(b),
    }
    return [...l].sort(by[sort])
  }, [recipes, q, cat, status, favOnly, sort, activeCol])

  const reelCount = (id: string) => reels.filter((r) => r.recipeId === id).length

  const saveCol = async () => {
    if (!editCol?.name?.trim()) return toast.error('Name is required')
    if (editCol.id) await repo.update('collections', editCol.id, { name: editCol.name.trim(), description: editCol.description ?? '' })
    else await repo.create('collections', { name: editCol.name.trim(), description: editCol.description ?? '', recipeIds: [] })
    setEditCol(null)
  }

  return (
    <PageContainer wide>
      <PageHeader
        eyebrow="Organize"
        title="Recipe Library"
        description="Every recipe you develop, test and film — with costs, scaling and linked reels."
        actions={
          <>
            <Button icon={<Upload />} onClick={() => nav('/studio?tab=import')}>Import</Button>
            <Button icon={<Sparkles />} onClick={() => nav('/studio?tab=generate')}>Generate</Button>
            <Button variant="primary" icon={<Plus />} onClick={() => nav('/recipes/new')}>New recipe</Button>
          </>
        }
      />
      <Tabs
        className="mb-6"
        value={tab}
        onChange={(v) => setParams(v === 'recipes' ? {} : { tab: v }, { replace: true })}
        tabs={[
          { value: 'recipes', label: 'All recipes', count: recipes.length },
          { value: 'collections', label: 'Collections', count: collections.length },
        ]}
      />

      {tab === 'collections' ? (
        <div>
          <div className="mb-4 flex justify-end"><Button icon={<FolderPlus />} onClick={() => setEditCol({ name: '', description: '' })}>New collection</Button></div>
          {collections.length === 0 ? (
            <EmptyState icon={<FolderPlus />} title="No collections yet" description="Group recipes into series like “No-bake desserts” or “Christmas 2026”." action={<Button variant="primary" onClick={() => setEditCol({ name: '', description: '' })}>Create collection</Button>} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {collections.map((c) => {
                const rs = c.recipeIds.map((id) => recipes.find((r) => r.id === id)).filter(Boolean) as typeof recipes
                return (
                  <Card key={c.id} padded={false} className="overflow-hidden">
                    <button className="grid h-40 w-full grid-cols-3 gap-0.5 bg-paper-2" onClick={() => setParams({ collection: c.id })}>
                      {[0, 1, 2].map((i) => (rs[i] ? <RecipeCover key={i} recipe={rs[i]} rounded={false} className="h-full" /> : <div key={i} className="bg-paper-3/40" />))}
                    </button>
                    <div className="flex items-start gap-2 p-4">
                      <button className="min-w-0 flex-1 text-left" onClick={() => setParams({ collection: c.id })}>
                        <div className="flex items-center gap-2"><h3 className="font-display text-[22px] leading-tight">{c.name}</h3>{c.isDemo && <DemoBadge />}</div>
                        <p className="mt-0.5 line-clamp-2 text-[12.5px] text-muted">{c.description || `${rs.length} recipes`}</p>
                        <div className="mt-1 font-meta text-[11.5px] text-muted">{rs.length} recipe{rs.length === 1 ? '' : 's'}</div>
                      </button>
                      <Menu
                        trigger={(p) => <button {...p} className="rounded p-1 text-muted hover:text-ink" aria-label="Collection options"><MoreHorizontal className="size-4" /></button>}
                        items={[
                          { label: 'Add recipes', icon: <Plus />, onClick: () => setPickFor(c) },
                          { label: 'Rename', icon: <Pencil />, onClick: () => setEditCol(c) },
                          'divider',
                          { label: 'Delete collection', icon: <Trash2 />, danger: true, onClick: async () => { if (await confirmDialog({ title: `Delete “${c.name}”?`, description: 'Recipes in it are not deleted.', confirmLabel: 'Delete', tone: 'danger' })) await repo.remove('collections', c.id) } },
                        ]}
                      />
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {activeCol && (
            <div className="mb-5 flex items-center justify-between rounded-[14px] bg-paper-2 px-4 py-3">
              <div><span className="eyebrow mr-2">Collection</span><span className="font-display text-[22px]">{activeCol.name}</span></div>
              <div className="flex gap-2">
                <Button size="sm" icon={<Plus />} onClick={() => setPickFor(activeCol)}>Add recipes</Button>
                <Button size="sm" variant="ghost" onClick={() => setParams({})}>Show all recipes</Button>
              </div>
            </div>
          )}
          <div className="mb-6 flex flex-wrap items-center gap-2.5">
            <SearchInput value={q} onChange={setQ} placeholder="Search title, ingredient, tag…" className="w-full md:w-[300px]" />
            <Select value={cat} onChange={(e) => setCat(e.target.value)} options={[{ value: 'all', label: 'All categories' }, ...RECIPE_CATEGORIES.map((c) => ({ value: c, label: labelize(c) }))]} className="w-[160px]" />
            <Select value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: 'active', label: 'Active' }, { value: 'all', label: 'All statuses' }, ...RECIPE_STATUSES.map((s) => ({ value: s, label: labelize(s) }))]} className="w-[140px]" />
            <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} options={[{ value: 'updated', label: 'Recently edited' }, { value: 'created', label: 'Newest' }, { value: 'title', label: 'A–Z' }, { value: 'time', label: 'Quickest' }]} className="w-[160px]" />
            <button onClick={() => setFavOnly((f) => !f)} className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border px-3 font-meta text-[12.5px] font-semibold', favOnly ? 'border-clay bg-clay-light text-clay' : 'border-line bg-white text-muted')}>
              <Heart className={cn('size-3.5', favOnly && 'fill-current')} /> Favourites
            </button>
            <div className="ml-auto"><Segmented size="sm" value={view} onChange={setView} options={[{ value: 'grid', label: <LayoutGrid className="size-4" /> }, { value: 'list', label: <List className="size-4" /> }]} /></div>
          </div>

          {loaded && recipes.length === 0 ? (
            <EmptyState icon={<BookOpen />} title="No recipes yet" description="Write one from scratch, paste one from your notes, or let the studio draft one for you." action={<><Button variant="primary" icon={<Plus />} onClick={() => nav('/recipes/new')}>New recipe</Button><Button icon={<Upload />} onClick={() => nav('/studio?tab=import')}>Import</Button></>} />
          ) : list.length === 0 ? (
            <EmptyState compact title="No recipes match" description="Try a different search or clear the filters." action={<Button onClick={() => { setQ(''); setCat('all'); setStatus('active'); setFavOnly(false) }}>Clear filters</Button>} />
          ) : view === 'grid' ? (
            <div className="grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
              {list.map((r) => <RecipeCard key={r.id} r={r} reelCount={reelCount(r.id)} />)}
            </div>
          ) : (
            <Card padded={false}>
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-line font-meta text-[11px] tracking-wide text-muted uppercase">
                  <tr><th className="p-3 pl-4">Recipe</th><th className="p-3">Category</th><th className="p-3">Time</th><th className="p-3">Servings</th><th className="p-3">Status</th><th className="p-3">Reels</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map((r) => (
                    <tr key={r.id} className="cursor-pointer hover:bg-paper/60" onClick={() => nav(`/recipes/${r.id}`)}>
                      <td className="p-3 pl-4"><div className="flex items-center gap-3"><RecipeCover recipe={r} className="size-10 shrink-0" /><span className="font-medium">{r.title}</span>{r.isDemo && <DemoBadge />}</div></td>
                      <td className="p-3 text-muted">{r.categories.map(labelize).join(', ') || '—'}</td>
                      <td className="num p-3">{minutes(totalMinutes(r))}</td>
                      <td className="num p-3">{r.servings}</td>
                      <td className="p-3"><Badge tone={RECIPE_STATUS_TONE[r.status]}>{labelize(r.status)}</Badge></td>
                      <td className="num p-3">{reelCount(r.id) || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}

      <Modal open={!!editCol} onClose={() => setEditCol(null)} title={editCol?.id ? 'Rename collection' : 'New collection'} size="sm" footer={<><Button variant="ghost" onClick={() => setEditCol(null)}>Cancel</Button><Button variant="primary" onClick={saveCol}>Save</Button></>}>
        <div className="grid gap-4">
          <Field label="Name" required><Input autoFocus value={editCol?.name ?? ''} onChange={(e) => setEditCol((c) => ({ ...c, name: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && saveCol()} /></Field>
          <Field label="Description"><Textarea rows={2} value={editCol?.description ?? ''} onChange={(e) => setEditCol((c) => ({ ...c, description: e.target.value }))} /></Field>
        </div>
      </Modal>
      <RecipePicker
        open={!!pickFor}
        onClose={() => setPickFor(null)}
        multiple
        initial={pickFor?.recipeIds}
        title={`Recipes in “${pickFor?.name ?? ''}”`}
        confirmLabel="Save collection"
        onPick={async (rs) => { if (pickFor) { await repo.update('collections', pickFor.id, { recipeIds: rs.map((r) => r.id) }); toast.success('Collection updated') } }}
      />
    </PageContainer>
  )
}
