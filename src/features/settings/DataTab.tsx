import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { AlertTriangle, Download, FileArchive, FileJson, MonitorSmartphone, RotateCcw, Sparkles, Trash2, Upload } from 'lucide-react'
import { Badge, Button, Card, Field, Input, KeyValue, Modal, Section, Segmented } from '@/components/ui'
import { saveSettings, storage, useSettings, useTable } from '@/data/store'
import { DATA_SCHEMA_VERSION, TABLE_NAMES, type TableName } from '@/data/schema'
import { fileStore, requestPersistentStorage } from '@/data/storage/files'
import { applyBackup, exportJSON, exportZip, readBackup, resetAll, validateBackup, type ImportReport, type ParsedBackup } from '@/services/backup'
import { countDemo, removeDemo, seedDemo } from '@/data/demo/seed'
import { downloadBlob, formatNumber, labelize } from '@/lib/utils'
import { ago, fmtDate } from '@/lib/dates'
import { confirmDialog, toast } from '@/stores/ui'

const bytes = (n?: number) => (n == null ? '—' : n < 1024 ** 2 ? `${(n / 1024).toFixed(0)} KB` : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${(n / 1024 ** 3).toFixed(2)} GB`)
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')

export function DataTab() {
  const nav = useNavigate()
  const prefs = useSettings('prefs')
  const media = useTable('media')
  const [est, setEst] = useState<{ usage?: number; quota?: number; persisted?: boolean }>({})
  const [counts, setCounts] = useState<Partial<Record<TableName, number>>>({})
  const [demo, setDemo] = useState<number | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [restore, setRestore] = useState<{ parsed: ParsedBackup; check: ReturnType<typeof validateBackup>; file: string } | null>(null)
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [report, setReport] = useState<ImportReport | null>(null)
  const [wipe, setWipe] = useState(false)
  const [wipeText, setWipeText] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const refresh = async () => {
    setEst(await fileStore.estimate())
    const c: Partial<Record<TableName, number>> = {}
    for (const t of TABLE_NAMES) c[t] = (await storage.getAll(t)).length
    setCounts(c)
    setDemo(await countDemo())
  }
  useEffect(() => { void refresh() }, [media.length])

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label)
    try { await fn() } catch (e) { toast.error(`${label} failed`, e instanceof Error ? e.message : String(e)) } finally { setBusy(null) }
  }
  const markBackup = () => saveSettings('prefs', { lastBackupAt: new Date().toISOString() })
  const userMediaBytes = media.filter((m) => m.storage.type !== 'url').reduce((a, m) => a + m.size, 0)

  const pickFile = async (f: File | undefined) => {
    if (!f) return
    await run('Reading backup', async () => {
      if (f.size > 8 * 1024 ** 3) throw new Error('File is larger than 8 GB.')
      const parsed = await readBackup(f)
      setRestore({ parsed, check: validateBackup(parsed), file: f.name })
      setMode('merge')
    })
    if (fileRef.current) fileRef.current.value = ''
  }
  const doRestore = async () => {
    if (!restore) return
    if (mode === 'replace' && !(await confirmDialog({ title: 'Replace all current data?', description: 'Everything in this browser is replaced with the backup. Export a backup first if you are not sure.', confirmLabel: 'Replace', tone: 'danger' }))) return
    await run('Restore', async () => {
      const r = await applyBackup(restore.parsed, mode, (m) => setBusy(m))
      setRestore(null)
      setReport(r)
      await refresh()
    })
  }

  return (
    <div className="max-w-[860px] space-y-10">
      <Card className="flex gap-3 !border-honey/40 !bg-honey-light/60">
        <MonitorSmartphone className="mt-0.5 size-5 shrink-0 text-honey" />
        <div className="text-[13.5px] text-ink-2">
          <b>Your data lives only in this browser on this device.</b> It is not synced to your phone, another browser or another computer, and clearing site data or using private mode deletes it. Export a backup regularly and restore it wherever you need it.
          <div className="mt-1 font-meta text-[12px] text-muted">Last backup: {prefs.lastBackupAt ? `${fmtDate(prefs.lastBackupAt)} (${ago(prefs.lastBackupAt)})` : 'never'}</div>
        </div>
      </Card>

      <Section title="Storage" actions={!est.persisted && <Button size="xs" onClick={async () => { const ok = await requestPersistentStorage(); toast[ok ? 'success' : 'info'](ok ? 'Storage is now persistent' : 'The browser declined', ok ? undefined : 'Browsers grant this based on usage; try again after installing the app or bookmarking it.'); await refresh() }}>Make persistent</Button>}>
        <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
          <KeyValue items={[
            ['Used', `${bytes(est.usage)}${est.quota ? ` of ${bytes(est.quota)}` : ''}`],
            ['Your media', `${media.filter((m) => m.storage.type !== 'url').length} files · ${bytes(userMediaBytes)}`],
            ['Persistent', est.persisted ? <Badge tone="sage">Yes</Badge> : <Badge tone="honey">No — browser may evict under pressure</Badge>],
            ['File storage', (fileStore as any).backend === 'opfs' ? 'Origin private file system' : 'IndexedDB'],
            ['Data version', `v${DATA_SCHEMA_VERSION}`],
          ]} />
          <div className="grid grid-cols-3 gap-x-4 gap-y-1.5 text-[12.5px]">
            {TABLE_NAMES.filter((t) => t !== 'settings').map((t) => <div key={t} className="flex justify-between border-b border-line py-1"><span className="text-muted">{labelize(t)}</span><span className="num">{formatNumber(counts[t] ?? 0)}</span></div>)}
          </div>
        </div>
      </Section>

      <Section title="Export" description="API keys are never included.">
        <div className="grid gap-3 md:grid-cols-3">
          <ExportCard icon={<FileJson />} title="Data only (JSON)" text="All records — recipes, reels, plans, results, settings. Small; no photos or videos." busy={busy === 'JSON'} onClick={() => run('JSON', async () => { downloadBlob(await exportJSON(), `cookflow-${stamp()}.json`); await markBackup(); toast.success('Backup downloaded') })} />
          <ExportCard icon={<FileArchive />} title="Full backup (ZIP)" text={`Records and all your media files (${bytes(userMediaBytes)}).`} busy={busy === 'ZIP' || !!busy?.startsWith('Comp') || !!busy?.startsWith('Add')} onClick={() => run('ZIP', async () => { downloadBlob(await exportZip(true, (m) => setBusy(m)), `cookflow-full-${stamp()}.zip`); await markBackup(); toast.success('Full backup downloaded') })} />
          <ExportCard icon={<Download />} title="Records (ZIP, no media)" text="Same as JSON, compressed, with a README." busy={busy === 'ZIP-lite'} onClick={() => run('ZIP-lite', async () => { downloadBlob(await exportZip(false), `cookflow-records-${stamp()}.zip`); await markBackup(); toast.success('Backup downloaded') })} />
        </div>
        {busy && !['JSON', 'ZIP', 'ZIP-lite'].includes(busy) && <p className="mt-2 font-meta text-[12px] text-muted">{busy}</p>}
      </Section>

      <Section title="Restore" description="Import a .json or .zip backup made by Cookflow Studio. Every record is validated before anything is written.">
        <input ref={fileRef} type="file" accept=".json,.zip,application/json,application/zip" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
        <Button icon={<Upload />} onClick={() => fileRef.current?.click()} loading={busy === 'Reading backup'}>Choose backup file…</Button>
      </Section>

      <Section title="Demo content">
        <Card className="flex flex-wrap items-center gap-3">
          <Sparkles className="size-5 text-sage" />
          <div className="flex-1 text-[13px]">{demo ? <><b>{demo}</b> demo records (sample recipes, reels, results and photos marked “Demo”).</> : 'No demo content loaded.'}</div>
          {demo ? (
            <Button icon={<Trash2 />} onClick={async () => { if (await confirmDialog({ title: 'Remove all demo content?', description: 'Your own records stay. Links from your records to demo items are cleared.', confirmLabel: 'Remove demo', tone: 'danger' })) await run('Remove demo', async () => { await removeDemo(); await refresh(); toast.success('Demo content removed') }) }}>Remove demo</Button>
          ) : (
            <Button icon={<RotateCcw />} onClick={() => run('Load demo', async () => { await seedDemo(); await refresh(); toast.success('Demo content loaded') })}>Load demo</Button>
          )}
        </Card>
      </Section>

      <Section title="Delete everything">
        <Card className="flex flex-wrap items-center gap-3 !border-rose/30">
          <AlertTriangle className="size-5 text-rose" />
          <div className="flex-1 text-[13px]">Permanently delete all recipes, reels, media, results, settings and your API key from this browser. This cannot be undone.</div>
          <Button variant="danger" icon={<Trash2 />} onClick={() => { setWipe(true); setWipeText('') }}>Delete all data</Button>
        </Card>
      </Section>

      <Modal open={!!restore} onClose={() => setRestore(null)} title="Restore backup" eyebrow={restore?.file} size="lg" footer={<><Button variant="ghost" onClick={() => setRestore(null)}>Cancel</Button><Button variant="primary" onClick={doRestore} loading={!!busy}>{mode === 'merge' ? 'Merge into my data' : 'Replace my data'}</Button></>}>
        {restore && (
          <div className="space-y-5 text-[13px]">
            <KeyValue items={[
              ['Exported', fmtDate(restore.parsed.manifest.exportedAt, 'd MMM yyyy, HH:mm')],
              ['Data version', `v${restore.parsed.manifest.schemaVersion}${restore.check.applied.length ? ` → migrated to v${DATA_SCHEMA_VERSION}` : ''}`],
              ['Media files', restore.parsed.manifest.includesMedia ? `${restore.parsed.manifest.mediaFiles} included` : 'not included (existing files are kept)'],
            ]} />
            <div className="grid grid-cols-3 gap-x-4 gap-y-1 md:grid-cols-4">
              {Object.entries(restore.check.counts).filter(([, n]) => n).map(([t, n]) => <div key={t} className="flex justify-between border-b border-line py-1"><span className="text-muted">{labelize(t)}</span><span className="num">{n}</span></div>)}
            </div>
            {restore.check.invalid.length > 0 && (
              <div className="rounded-xl bg-rose-light/60 p-3">
                <div className="mb-1 font-medium text-rose">{restore.check.invalid.length} invalid record{restore.check.invalid.length === 1 ? '' : 's'} will be skipped</div>
                <ul className="max-h-32 overflow-auto font-meta text-[11.5px] text-ink-2">{restore.check.invalid.slice(0, 30).map((x, i) => <li key={i}>{x.table}{x.id ? ` · ${x.id}` : ''}: {x.error}</li>)}</ul>
              </div>
            )}
            <Field label="How to restore">
              <Segmented value={mode} onChange={setMode} options={[{ value: 'merge', label: 'Merge (keep my data, update matching records)' }, { value: 'replace', label: 'Replace everything' }]} />
            </Field>
          </div>
        )}
      </Modal>

      <Modal open={!!report} onClose={() => setReport(null)} title="Restore complete" size="sm" footer={<Button variant="primary" onClick={() => setReport(null)}>Done</Button>}>
        {report && (
          <div className="space-y-2 text-[13px]">
            <p>{Object.values(report.valid).reduce((a, n) => a + (n ?? 0), 0)} records restored, {report.mediaRestored} media files restored.</p>
            {report.invalid.length > 0 && <p className="text-clay">{report.invalid.length} invalid records skipped.</p>}
            {report.mediaMissing > 0 && <p className="text-clay">{report.mediaMissing} media files were not in the backup and are not on this device — they show as missing.</p>}
            {report.migrationsApplied.length > 0 && <p className="text-muted">Upgraded from data version {report.manifest.schemaVersion}.</p>}
          </div>
        )}
      </Modal>

      <Modal open={wipe} onClose={() => setWipe(false)} title="Delete all data?" size="sm" footer={<><Button variant="ghost" onClick={() => setWipe(false)}>Cancel</Button><Button variant="danger" disabled={wipeText !== 'DELETE'} loading={busy === 'Delete'} onClick={() => run('Delete', async () => { await resetAll(); setWipe(false); toast.success('All data deleted'); nav('/onboarding') })}>Delete permanently</Button></>}>
        <div className="space-y-3 text-[13px]">
          <p>This removes every record and file Cookflow stored in this browser, including your API key. Consider exporting a full backup first.</p>
          <Field label='Type "DELETE" to confirm'><Input value={wipeText} onChange={(e) => setWipeText(e.target.value)} autoFocus /></Field>
        </div>
      </Modal>
    </div>
  )
}

function ExportCard({ icon, title, text, onClick, busy }: { icon: React.ReactNode; title: string; text: string; onClick: () => void; busy: boolean }) {
  return (
    <Card className="flex flex-col">
      <div className="mb-2 text-sage [&>svg]:size-5">{icon}</div>
      <div className="text-[14px] font-medium">{title}</div>
      <p className="mt-1 flex-1 text-[12.5px] text-muted">{text}</p>
      <Button className="mt-3" size="sm" icon={<Download />} onClick={onClick} loading={busy}>Download</Button>
    </Card>
  )
}

