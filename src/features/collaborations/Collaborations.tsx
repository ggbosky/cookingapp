import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Check, Clapperboard, FileText, Handshake, Mail, Pencil, Plus, Printer, Trash2, X } from 'lucide-react'
import { Badge, Button, Card, Checkbox, Drawer, EmptyState, Field, IconButton, Input, Modal, NumberInput, PageContainer, PageHeader, Segmented, Select, Stat, Textarea } from '@/components/ui'
import { DemoBadge } from '@/components/shared/badges'
import { repo, useSettings, useTable } from '@/data/store'
import { COLLAB_STATUSES, type Collaboration } from '@/data/schema'
import { labelize, money, uid } from '@/lib/utils'
import { daysUntil, fmtDate, todayISO } from '@/lib/dates'
import { confirmDialog, toast } from '@/stores/ui'
import { CreateReelModal } from '@/features/reels/CreateReelModal'
import { STATUS_LABEL } from '@/features/reels/status'
import { t, tn, lang } from '@/i18n'

type Status = Collaboration['status']
const TONE: Record<Status, 'neutral' | 'sky' | 'honey' | 'sage' | 'clay'> = { new: 'neutral', negotiating: 'honey', confirmed: 'sky', in_progress: 'clay', delivered: 'sage', paid: 'sage' }

export default function Collaborations() {
  const collabs = useTable('collaborations')
  const profile = useSettings('profile')
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<'board' | 'list'>('board')
  const [edit, setEdit] = useState<Partial<Collaboration> | null>(null)
  const openId = params.get('id')
  const open = collabs.find((c) => c.id === openId)
  const cur = profile.currency
  const stats = useMemo(() => {
    const active = collabs.filter((c) => c.status !== 'paid')
    const invoiced = collabs.flatMap((c) => c.invoices)
    return {
      active: active.length,
      pipeline: active.reduce((a, c) => a + c.fee, 0),
      paid: invoiced.filter((i) => i.paid).reduce((a, i) => a + i.amount, 0),
      outstanding: invoiced.filter((i) => !i.paid).reduce((a, i) => a + i.amount, 0),
      overdue: invoiced.filter((i) => !i.paid && i.dueAt && daysUntil(i.dueAt) < 0).length,
    }
  }, [collabs])
  const setOpen = (id?: string) => setParams(id ? { id } : {}, { replace: true })
  return (
    <PageContainer wide>
      <PageHeader eyebrow={t('Grow')} title={t('Collaborations')} description={t('Brand deals from first email to paid invoice.')} actions={<><Link to="/collaborations/media-kit"><Button icon={<FileText />}>{t('Media kit')}</Button></Link><Button variant="primary" icon={<Plus />} onClick={() => setEdit({ status: 'new', fee: 0, videosRequired: 1, storiesRequired: 0 })}>{t('New collaboration')}</Button></>} />
      <div className="mb-8 grid grid-cols-2 gap-6 md:grid-cols-4">
        <Stat label={t('Active deals')} value={stats.active} />
        <Stat label={t('Pipeline value')} value={money(stats.pipeline, cur)} />
        <Stat label={t('Paid')} value={money(stats.paid, cur)} />
        <Stat label={t('Outstanding')} value={money(stats.outstanding, cur)} sub={stats.overdue ? `${stats.overdue} overdue` : undefined} />
      </div>
      {collabs.length === 0 ? (
        <EmptyState icon={<Handshake />} title={t('No collaborations yet')} description={t('Track brand deals, deliverables, deadlines and invoices in one place.')} action={<Button variant="primary" icon={<Plus />} onClick={() => setEdit({ status: 'new', fee: 0, videosRequired: 1, storiesRequired: 0 })}>{t('Add first collaboration')}</Button>} />
      ) : (
        <>
          <Segmented className="mb-5" value={view} onChange={setView} options={[{ value: 'board', label: t('Pipeline') }, { value: 'list', label: t('List') }]} />
          {view === 'board' ? (
            <div className="grid grid-flow-col auto-cols-[minmax(220px,1fr)] gap-4 overflow-x-auto pb-4">
              {COLLAB_STATUSES.map((s) => {
                const items = collabs.filter((c) => c.status === s)
                return (
                  <div key={s} className="rounded-2xl bg-paper-2/60 p-3" onDragOver={(e) => e.preventDefault()} onDrop={async (e) => { const id = e.dataTransfer.getData('text/collab'); if (id) await repo.update('collaborations', id, { status: s }) }}>
                    <div className="mb-3 flex items-center justify-between px-1"><span className="eyebrow">{labelize(s)}</span><span className="font-meta text-[11px] text-muted">{items.length}</span></div>
                    <div className="min-h-16 space-y-2.5">
                      {items.map((c) => (
                        <button key={c.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/collab', c.id)} onClick={() => setOpen(c.id)} className="block w-full rounded-xl border border-line bg-white p-3 text-left transition hover:border-sage">
                          <div className="flex items-center gap-2"><span className="flex-1 truncate text-[14px] font-medium">{c.brand}</span>{c.isDemo && <DemoBadge />}</div>
                          <div className="truncate text-[12px] text-muted">{c.product || '—'}</div>
                          <div className="mt-2 flex items-center justify-between font-meta text-[11.5px]"><span className="num font-semibold">{money(c.fee, cur)}</span>{c.deadline && <span className={daysUntil(c.deadline) < 0 && s !== 'paid' && s !== 'delivered' ? 'text-rose' : 'text-muted'}>{fmtDate(c.deadline, 'd MMM')}</span>}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <Card padded={false}>
              <table className="w-full text-[13px]">
                <thead className="border-b border-line font-meta text-[11px] tracking-wide text-muted uppercase"><tr><th className="p-3 pl-4 text-left">{t('Brand')}</th><th className="p-3 text-left">{t('Status')}</th><th className="p-3 text-left">{t('Deliverables')}</th><th className="p-3 text-left">{t('Deadline')}</th><th className="p-3 text-right">{t('Fee')}</th><th className="p-3 pr-4 text-right">{t('Invoiced')}</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {[...collabs].sort((a, b) => (a.deadline ?? '9').localeCompare(b.deadline ?? '9')).map((c) => (
                    <tr key={c.id} className="cursor-pointer hover:bg-paper/60" onClick={() => setOpen(c.id)}>
                      <td className="p-3 pl-4"><div className="flex items-center gap-2 font-medium">{c.brand}{c.isDemo && <DemoBadge />}</div><div className="text-[12px] text-muted">{c.product}</div></td>
                      <td className="p-3"><Badge tone={TONE[c.status]}>{labelize(c.status)}</Badge></td>
                      <td className="p-3 text-muted">{tn(c.videosRequired, '{n} reel', '{n} reels')}{c.storiesRequired ? `, ${c.storiesRequired} stories` : ''}</td>
                      <td className="p-3 text-muted">{c.deadline ? fmtDate(c.deadline) : '—'}</td>
                      <td className="num p-3 text-right">{money(c.fee, cur)}</td>
                      <td className="num p-3 pr-4 text-right">{money(c.invoices.reduce((a, i) => a + i.amount, 0), cur)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}
      <CollabDrawer collab={open} onClose={() => setOpen()} onEdit={(c) => setEdit(c)} />
      <CollabModal value={edit} onClose={() => setEdit(null)} onSaved={(id) => setOpen(id)} />
    </PageContainer>
  )
}

function CollabModal({ value, onClose, onSaved }: { value: Partial<Collaboration> | null; onClose: () => void; onSaved: (id: string) => void }) {
  const [v, setV] = useState<Partial<Collaboration>>({})
  useEffect(() => { if (value) setV(value) }, [value])
  const save = async () => {
    if (!v.brand?.trim()) return toast.error(t('Brand name is required'))
    if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) return toast.error(t('Email address looks invalid'))
    const data = { brand: v.brand.trim(), contactName: v.contactName ?? '', email: v.email ?? '', product: v.product ?? '', fee: v.fee ?? 0, deadline: v.deadline || undefined, videosRequired: v.videosRequired ?? 1, storiesRequired: v.storiesRequired ?? 0, terms: v.terms ?? '', status: v.status ?? 'new', results: v.results ?? '' }
    if (v.id) { await repo.update('collaborations', v.id, data); onSaved(v.id) }
    else { const c = await repo.create('collaborations', { ...data, invoices: [], reelIds: [] }); onSaved(c.id) }
    toast.success(t('Collaboration saved'))
    onClose()
  }
  return (
    <Modal open={!!value} onClose={onClose} size="lg" title={v.id ? t('Edit collaboration') : t('New collaboration')} footer={<><Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button><Button variant="primary" onClick={save}>{t('Save')}</Button></>}>
      <div className="grid gap-4">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t('Brand')} required><Input autoFocus value={v.brand ?? ''} onChange={(e) => setV({ ...v, brand: e.target.value })} /></Field>
          <Field label={t('Product / campaign')}><Input value={v.product ?? ''} onChange={(e) => setV({ ...v, product: e.target.value })} /></Field>
          <Field label={t('Contact name')}><Input value={v.contactName ?? ''} onChange={(e) => setV({ ...v, contactName: e.target.value })} /></Field>
          <Field label={t('Contact email')}><Input type="email" value={v.email ?? ''} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Field label={t('Fee')}><NumberInput value={v.fee ?? null} onChange={(f) => setV({ ...v, fee: f ?? 0 })} min={0} /></Field>
          <Field label={t('Reels')}><NumberInput value={v.videosRequired ?? null} onChange={(f) => setV({ ...v, videosRequired: f ?? 0 })} min={0} /></Field>
          <Field label={t('Stories')}><NumberInput value={v.storiesRequired ?? null} onChange={(f) => setV({ ...v, storiesRequired: f ?? 0 })} min={0} /></Field>
          <Field label={t('Deadline')}><Input type="date" value={v.deadline ?? ''} onChange={(e) => setV({ ...v, deadline: e.target.value })} /></Field>
          <Field label={t('Status')}><Select value={v.status ?? 'new'} onChange={(e) => setV({ ...v, status: e.target.value as Status })} options={COLLAB_STATUSES.map((s) => ({ value: s, label: labelize(s) }))} /></Field>
        </div>
        <Field label={t('Terms & brief')} hint={t('Usage rights, exclusivity, required mentions, approval rounds…')}><Textarea rows={4} value={v.terms ?? ''} onChange={(e) => setV({ ...v, terms: e.target.value })} /></Field>
        <Field label={t('Results / notes')}><Textarea rows={2} value={v.results ?? ''} onChange={(e) => setV({ ...v, results: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

function CollabDrawer({ collab: c, onClose, onEdit }: { collab?: Collaboration; onClose: () => void; onEdit: (c: Collaboration) => void }) {
  const reels = useTable('reels')
  const profile = useSettings('profile')
  const [inv, setInv] = useState<{ number: string; amount: number | null; dueAt: string } | null>(null)
  const [newReel, setNewReel] = useState(false)
  const cur = profile.currency
  if (!c) return null
  const linked = reels.filter((r) => c.reelIds.includes(r.id) || r.collaborationId === c.id)
  const nextNumber = () => `${new Date().getFullYear()}-${String(c.invoices.length + 1).padStart(3, '0')}`
  const addInvoice = async () => {
    if (!inv?.number.trim() || !inv.amount) return toast.error(t('Invoice number and amount are required'))
    await repo.update('collaborations', c.id, { invoices: [...c.invoices, { id: uid('inv'), number: inv.number.trim(), amount: inv.amount, issuedAt: todayISO(), dueAt: inv.dueAt || undefined, paid: false }] })
    setInv(null)
  }
  const togglePaid = async (id: string) => {
    const invoices = c.invoices.map((i) => (i.id === id ? { ...i, paid: !i.paid } : i))
    await repo.update('collaborations', c.id, { invoices, status: invoices.length && invoices.every((i) => i.paid) && c.status === 'delivered' ? 'paid' : c.status })
  }
  return (
    <Drawer open onClose={onClose} width={560} eyebrow={t('Collaboration')} title={c.brand}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Select className="w-44" value={c.status} onChange={(e) => repo.update('collaborations', c.id, { status: e.target.value as Status })} options={COLLAB_STATUSES.map((s) => ({ value: s, label: labelize(s) }))} aria-label={t('Status')} />
          {c.isDemo && <DemoBadge />}
          <Button size="sm" variant="ghost" icon={<Pencil />} onClick={() => onEdit(c)}>{t('Edit')}</Button>
          {c.email && <a href={`mailto:${c.email}`} className="ml-auto"><Button size="sm" icon={<Mail />}>{c.contactName ? t('Email {name}', { name: c.contactName }) : t('Email contact')}</Button></a>}
        </div>
        <div className="grid grid-cols-2 gap-4 text-[13px]">
          <div><div className="eyebrow mb-1">{t('Product')}</div>{c.product || '—'}</div>
          <div><div className="eyebrow mb-1">{t('Fee')}</div><span className="num">{money(c.fee, cur)}</span></div>
          <div><div className="eyebrow mb-1">{t('Deliverables')}</div>{tn(c.videosRequired, '{n} reel', '{n} reels')} · {t('{storiesRequired} stories', { storiesRequired: c.storiesRequired })}</div>
          <div><div className="eyebrow mb-1">{t('Deadline')}</div>{c.deadline ? `${fmtDate(c.deadline)} (${daysUntil(c.deadline) >= 0 ? t('in {n} d', { n: daysUntil(c.deadline) }) : t('{n} d ago', { n: -daysUntil(c.deadline) })})` : '—'}</div>
        </div>
        {c.terms && <div><div className="eyebrow mb-1">{t('Terms & brief')}</div><p className="text-[13px] whitespace-pre-wrap text-ink-2">{c.terms}</p></div>}
        <div>
          <div className="mb-2 flex items-center justify-between"><span className="eyebrow">{t('Reels ({length}/{videosRequired}', { length: linked.length, videosRequired: c.videosRequired })})</span><div className="flex gap-1.5">
            <Select className="!h-8 w-44 text-[12px]" value="" onChange={async (e) => { if (e.target.value) { await repo.update('collaborations', c.id, { reelIds: [...c.reelIds, e.target.value] }); await repo.update('reels', e.target.value, { collaborationId: c.id }) } }} options={[{ value: '', label: t('Link existing reel…') }, ...reels.filter((r) => !linked.includes(r)).map((r) => ({ value: r.id, label: r.title }))]} aria-label={t('Link reel')} />
            <Button size="sm" icon={<Plus />} onClick={() => setNewReel(true)}>{t('New')}</Button>
          </div></div>
          {linked.length === 0 ? <p className="text-[12.5px] text-muted">{t('No reels linked yet.')}</p> : (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {linked.map((r) => (
                <li key={r.id} className="flex items-center gap-2 px-3 py-2 text-[13px]"><Clapperboard className="size-4 text-muted" /><Link to={`/reels/${r.id}`} className="flex-1 truncate hover:underline">{r.title}</Link><Badge>{STATUS_LABEL[r.status]}</Badge><IconButton size="xs" label={t('Unlink')} onClick={async () => { await repo.update('collaborations', c.id, { reelIds: c.reelIds.filter((x) => x !== r.id) }); if (r.collaborationId === c.id) await repo.update('reels', r.id, { collaborationId: undefined }) }}><X /></IconButton></li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between"><span className="eyebrow">{t('Invoices')}</span><Button size="sm" icon={<Plus />} onClick={() => setInv({ number: nextNumber(), amount: c.fee - c.invoices.reduce((a, i) => a + i.amount, 0) || null, dueAt: '' })}>{t('Invoice')}</Button></div>
          {inv && (
            <div className="mb-3 grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2 rounded-xl bg-paper p-3">
              <Field label={t('Number')}><Input value={inv.number} onChange={(e) => setInv({ ...inv, number: e.target.value })} /></Field>
              <Field label={t('Amount')}><NumberInput value={inv.amount} onChange={(a) => setInv({ ...inv, amount: a })} min={0} /></Field>
              <Field label={t('Due')}><Input type="date" value={inv.dueAt} onChange={(e) => setInv({ ...inv, dueAt: e.target.value })} /></Field>
              <div className="flex gap-1"><IconButton label={t('Save invoice')} onClick={addInvoice}><Check /></IconButton><IconButton label={t('Cancel')} onClick={() => setInv(null)}><X /></IconButton></div>
            </div>
          )}
          {c.invoices.length === 0 && !inv ? <p className="text-[12.5px] text-muted">{t('No invoices recorded.')}</p> : (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {c.invoices.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                  <Checkbox checked={i.paid} onChange={() => togglePaid(i.id)} label={<span className="sr-only">{t('Mark paid')}</span>} />
                  <div className="flex-1"><div className="font-medium">#{i.number}</div><div className="font-meta text-[11px] text-muted">{t('Issued {date}', { date: fmtDate(i.issuedAt) })}{i.dueAt ? ' · ' + t('due {date}', { date: fmtDate(i.dueAt) }) : ''}</div></div>
                  {i.paid ? <Badge tone="sage">{t('Paid')}</Badge> : i.dueAt && daysUntil(i.dueAt) < 0 ? <Badge tone="rose">{t('Overdue')}</Badge> : <Badge tone="honey">{t('Open')}</Badge>}
                  <span className="num w-24 text-right font-semibold">{money(i.amount, cur)}</span>
                  <IconButton size="xs" label={t('Print invoice')} onClick={() => printInvoice(c, i, profile, cur)}><Printer /></IconButton>
                  <IconButton size="xs" label={t('Delete invoice')} onClick={async () => { if (await confirmDialog({ title: t('Delete invoice #{number}?', { number: i.number }), confirmLabel: t('Delete'), tone: 'danger' })) repo.update('collaborations', c.id, { invoices: c.invoices.filter((x) => x.id !== i.id) }) }}><Trash2 /></IconButton>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Field label={t('Results / notes')}><Textarea rows={3} defaultValue={c.results} key={c.id} onBlur={(e) => e.target.value !== c.results && repo.update('collaborations', c.id, { results: e.target.value })} placeholder={t('Deliverable links, feedback, performance…')} /></Field>
        <Button variant="ghost" icon={<Trash2 />} onClick={async () => {
          if (!(await confirmDialog({ title: t('Delete collaboration with {brand}?', { brand: c.brand }), description: t('Linked reels are kept but unlinked.'), confirmLabel: t('Delete'), tone: 'danger' }))) return
          for (const r of linked) await repo.update('reels', r.id, { collaborationId: undefined })
          await repo.remove('collaborations', c.id)
          onClose()
        }}>{t('Delete collaboration')}</Button>
      </div>
      <CreateReelModal open={newReel} onClose={() => setNewReel(false)} initialCollabId={c.id} />
    </Drawer>
  )
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)

function printInvoice(c: Collaboration, i: Collaboration['invoices'][number], profile: { name: string; contactEmail?: string; location?: string; instagram: string }, cur: string) {
  const w = window.open('', '_blank', 'width=800,height=1000')
  if (!w) return toast.error(t('Pop-up blocked'), t('Allow pop-ups for this site to print invoices.'))
  w.document.write(`<!doctype html><html lang="${lang}"><head><title>${esc(t('Invoice'))} ${esc(i.number)}</title><style>body{font-family:system-ui,sans-serif;color:#282720;margin:48px;font-size:14px}h1{font-family:Georgia,serif;font-weight:400;font-size:40px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:32px}td,th{padding:10px 0;border-bottom:1px solid #E5E1D8;text-align:left}th{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#827F75}.r{text-align:right}.grid{display:flex;justify-content:space-between;margin-top:32px}.muted{color:#827F75}.tot{font-size:20px;font-weight:600}</style></head><body>
<h1>${esc(t('Invoice'))}</h1><div class="muted">#${esc(i.number)} · ${esc(t('issued {date}', { date: fmtDate(i.issuedAt) }))}${i.dueAt ? ` · ${esc(t('due {date}', { date: fmtDate(i.dueAt) }))}` : ''}</div>
<div class="grid"><div><div class="muted">${esc(t('From'))}</div><b>${esc(profile.name || t('Creator'))}</b><br>${esc(profile.instagram ? '@' + profile.instagram.replace(/^@/, '') : '')}<br>${esc(profile.contactEmail ?? '')}<br>${esc(profile.location ?? '')}</div><div><div class="muted">${esc(t('To'))}</div><b>${esc(c.brand)}</b><br>${esc(c.contactName)}<br>${esc(c.email)}</div></div>
<table><tr><th>${esc(t('Description'))}</th><th class="r">${esc(t('Amount'))}</th></tr><tr><td>${esc(c.product || t('Content collaboration'))} — ${esc(tn(c.videosRequired, '{n} reel', '{n} reels'))}${c.storiesRequired ? `, ${esc(tn(c.storiesRequired, '{n} story', '{n} stories'))}` : ''}</td><td class="r">${esc(money(i.amount, cur))}</td></tr><tr><td class="tot">${esc(t('Total'))}</td><td class="r tot">${esc(money(i.amount, cur))}</td></tr></table>
<p class="muted" style="margin-top:40px">${esc(t('Add your bank details and tax ID as required in your country before sending.'))}</p>
<script>window.onload=()=>window.print()</script></body></html>`)
  w.document.close()
}
