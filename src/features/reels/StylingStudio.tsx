import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Check, ImagePlus, Lightbulb, Pencil, Plus, Trash2, Wand2, X } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, IconButton, Input, Modal, PageContainer, PageHeader, Section, Select, Tabs, Textarea } from '@/components/ui'
import { RecipePicker, RecipeCover, MediaPicker } from '@/components/shared/pickers'
import { AssetImage } from '@/components/shared/media'
import { SourceBadge, DemoBadge } from '@/components/shared/badges'
import { repo, useRow, useTable } from '@/data/store'
import { KITCHEN_ITEM_TYPES, type KitchenItem } from '@/data/schema'
import { buildContext, useAI, type StylingAdvice } from '@/ai'
import { groupBy, labelize } from '@/lib/utils'
import { confirmDialog, toast } from '@/stores/ui'
import { t, tr } from '@/i18n'

export default function StylingStudio() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as 'styling' | 'kitchen') ?? 'styling'
  return (
    <PageContainer wide>
      <PageHeader eyebrow={t('Reel Director')} title={t('Food Styling')} description={t('Plating, props, colour and light for each recipe — based on what you actually own.')} actions={<Link to="/inspiration?tab=moodboards"><Button variant="ghost">{t('Moodboards')}</Button></Link>} />
      <Tabs className="mb-7" value={tab} onChange={(v) => { const n = new URLSearchParams(params); n.set('tab', v); setParams(n, { replace: true }) }} tabs={[{ value: 'styling', label: t('Styling assistant') }, { value: 'kitchen', label: t('My kitchen setup') }]} />
      {tab === 'styling' ? <Styling /> : <Kitchen />}
    </PageContainer>
  )
}

function Styling() {
  const [params, setParams] = useSearchParams()
  const ai = useAI()
  const recipe = useRow('recipes', params.get('recipe')) ?? undefined
  const kitchen = useTable('kitchen')
  const [pick, setPick] = useState(false)
  const [advice, setAdvice] = useState<StylingAdvice | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async () => {
    if (!recipe) return
    setBusy(true)
    try {
      setAdvice(await ai.stylingAdvice(recipe, await buildContext()))
    } catch (e) {
      toast.error(t('Styling advice failed'), e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => { setAdvice(null); if (recipe) run() }, [recipe?.id, kitchen.length])

  return (
    <div className="grid gap-8 xl:grid-cols-[320px_minmax(0,1fr)]">
      <div className="space-y-4">
        <Card>
          <div className="eyebrow mb-2">{t('Recipe')}</div>
          {recipe ? <><RecipeCover recipe={recipe} className="aspect-[4/3]" /><div className="mt-2 font-display text-[22px] leading-tight">{recipe.title}</div></> : <p className="text-[13px] text-muted">{t('Choose the dish you want to style.')}</p>}
          <Button className="mt-3 w-full" variant={recipe ? 'secondary' : 'primary'} onClick={() => setPick(true)}>{recipe ? t('Change recipe') : t('Choose recipe')}</Button>
        </Card>
        <Card className="text-[12.5px] text-muted">{tr(kitchen.length === 1 ? 'Suggestions use the {count} item in {link}. The more you add, the more specific the advice.' : 'Suggestions use the {count} items in {link}. The more you add, the more specific the advice.', { count: kitchen.length, link: <button className="link" onClick={() => setParams({ tab: 'kitchen' })}>{t('My kitchen setup')}</button> })}</Card>
      </div>
      <div className="min-w-0">
        {!recipe ? (
          <EmptyState icon={<Lightbulb />} title={t('Pick a recipe')} description={t('You’ll get vessel, angle, background, colour palette, light and garnish suggestions.')} />
        ) : !advice ? (
          <Card className="text-[13px] text-muted">{busy ? t('Thinking about plates and light…') : <Button icon={<Wand2 />} onClick={run}>{t('Get styling advice')}</Button>}</Card>
        ) : (
          <div className="space-y-5">
            <Card className="p-6">
              <div className="mb-2 flex items-center gap-2"><span className="eyebrow">{t('Direction')}</span><SourceBadge isAI={ai.isAI} /></div>
              <p className="font-display text-[24px] leading-snug">{advice.summary}</p>
              <div className="mt-5 flex gap-2">{advice.palette.map((c) => <div key={c.hex} className="text-center"><div className="size-14 rounded-xl border border-line" style={{ background: c.hex }} /><div className="mt-1 font-meta text-[10.5px] text-muted">{c.name}</div></div>)}</div>
            </Card>
            <div className="grid gap-4 md:grid-cols-2">
              {advice.sections.map((s) => (
                <Card key={s.title}>
                  <div className="eyebrow mb-2">{s.title}</div>
                  <ul className="space-y-1.5 text-[13.5px] leading-relaxed text-ink-2">{s.items.map((i, k) => <li key={k} className="flex gap-2"><Check className="mt-1 size-3.5 shrink-0 text-sage" />{i}</li>)}</ul>
                </Card>
              ))}
            </div>
            {(advice.equipmentUsed.length > 0 || advice.missingEquipment.length > 0) && (
              <Card className="grid gap-4 md:grid-cols-2">
                <div><div className="eyebrow mb-2">{t('From your kitchen')}</div>{advice.equipmentUsed.length ? <div className="flex flex-wrap gap-1.5">{advice.equipmentUsed.map((e) => <Badge key={e} tone="sage">{e}</Badge>)}</div> : <p className="text-[12.5px] text-muted">{t('Nothing matching yet.')}</p>}</div>
                <div><div className="eyebrow mb-2">{t('Would help')}</div>{advice.missingEquipment.length ? <div className="flex flex-wrap gap-1.5">{advice.missingEquipment.map((e) => <Badge key={e} tone="outline">{e}</Badge>)}</div> : <p className="text-[12.5px] text-muted">{t('You have what you need.')}</p>}</div>
              </Card>
            )}
          </div>
        )}
      </div>
      <RecipePicker open={pick} onClose={() => setPick(false)} onPick={([r]) => r && setParams({ recipe: r.id })} />
    </div>
  )
}

function Kitchen() {
  const items = useTable('kitchen')
  const [edit, setEdit] = useState<Partial<KitchenItem> | null>(null)
  const [pickPhoto, setPickPhoto] = useState(false)
  const grouped = groupBy([...items].sort((a, b) => a.name.localeCompare(b.name)), (i) => i.type)
  const save = async () => {
    if (!edit?.name?.trim()) return toast.error(t('Name is required'))
    const data = { name: edit.name.trim(), type: edit.type ?? 'plate', color: edit.color ?? '', material: edit.material ?? '', notes: edit.notes ?? '', assetId: edit.assetId }
    if (edit.id) await repo.update('kitchen', edit.id, data)
    else await repo.create('kitchen', data)
    setEdit(null)
  }
  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <p className="text-[13px] text-muted">{t('Plates, glasses, boards, backgrounds, lights and cameras you own. Used for styling suggestions and shot planning.')}</p>
        <Button variant="primary" icon={<Plus />} onClick={() => setEdit({ type: 'plate' })}>{t('Add item')}</Button>
      </div>
      {items.length === 0 ? (
        <EmptyState icon={<ImagePlus />} title={t('Your prop cupboard is empty')} description={t('Add the plates, backgrounds and lights you actually use.')} action={<Button variant="primary" onClick={() => setEdit({ type: 'plate' })}>{t('Add first item')}</Button>} />
      ) : (
        <div className="space-y-8">
          {KITCHEN_ITEM_TYPES.filter((tt) => grouped[tt]?.length).map((tt) => (
            <Section key={tt} title={t(labelize(tt) + 's')}>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
                {grouped[tt].map((i) => (
                  <Card key={i.id} padded={false} className="group overflow-hidden">
                    <AssetImage assetId={i.assetId} label={i.name} className="aspect-square" />
                    <div className="p-3">
                      <div className="flex items-start gap-1"><div className="min-w-0 flex-1 truncate text-[13px] font-medium">{i.name}</div>{i.isDemo && <DemoBadge />}</div>
                      <div className="truncate font-meta text-[11px] text-muted">{[i.color, i.material].filter(Boolean).join(' · ') || '—'}</div>
                      <div className="mt-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <IconButton size="xs" label={t('Edit')} onClick={() => setEdit(i)}><Pencil /></IconButton>
                        <IconButton size="xs" label={t('Delete')} onClick={async () => { if (await confirmDialog({ title: t('Remove {name}?', { name: i.name }), confirmLabel: t('Remove'), tone: 'danger' })) repo.remove('kitchen', i.id) }}><Trash2 /></IconButton>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </Section>
          ))}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? t('Edit item') : t('Add to my kitchen')} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>{t('Cancel')}</Button><Button variant="primary" onClick={save}>{t('Save')}</Button></>}>
        {edit && (
          <div className="grid gap-4">
            <Field label={t('Name')} required><Input autoFocus value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder={t('e.g. Speckled stoneware bowl')} /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label={t('Type')}><Select value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as KitchenItem['type'] })} options={KITCHEN_ITEM_TYPES.map((tt) => ({ value: tt, label: labelize(tt) }))} /></Field>
              <Field label={t('Colour')}><Input value={edit.color ?? ''} onChange={(e) => setEdit({ ...edit, color: e.target.value })} /></Field>
              <Field label={t('Material')}><Input value={edit.material ?? ''} onChange={(e) => setEdit({ ...edit, material: e.target.value })} /></Field>
            </div>
            <Field label={t('Notes')}><Textarea rows={2} value={edit.notes ?? ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
            <Field label={t('Photo')}>
              <div className="flex items-center gap-3">
                {edit.assetId && <AssetImage assetId={edit.assetId} className="size-16 rounded-lg" />}
                <Button size="sm" icon={<ImagePlus />} onClick={() => setPickPhoto(true)}>{edit.assetId ? t('Change') : t('Add photo')}</Button>
                {edit.assetId && <IconButton size="sm" label={t('Remove photo')} onClick={() => setEdit({ ...edit, assetId: undefined })}><X /></IconButton>}
              </div>
            </Field>
          </div>
        )}
      </Modal>
      <MediaPicker open={pickPhoto} onClose={() => setPickPhoto(false)} kind="image" uploadCategory="kitchen" onPick={([a]) => a && setEdit((e) => ({ ...e, assetId: a.id }))} />
    </div>
  )
}
