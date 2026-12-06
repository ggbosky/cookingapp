import { useState } from 'react'
import { Check, Eye, EyeOff, KeyRound, PlugZap, ShieldCheck, Trash2 } from 'lucide-react'
import { Badge, Button, Card, Checkbox, Field, Input, Section, Select, Switch } from '@/components/ui'
import { saveSettings, useSettings } from '@/data/store'
import { ANTHROPIC_MODELS, AnthropicProvider } from '@/ai/anthropic'
import { buildContext } from '@/ai'
import { fmtDate } from '@/lib/dates'
import { nowIso } from '@/lib/utils'
import { confirmDialog, toast } from '@/stores/ui'
import { t } from '@/i18n'

export function AITab() {
  const ai = useSettings('ai')
  const [key, setKey] = useState('')
  const [show, setShow] = useState(false)
  const [testing, setTesting] = useState(false)
  const [consent, setConsent] = useState(!!ai.consentAcceptedAt)
  const active = ai.provider === 'anthropic' && !!ai.anthropicApiKey && !!ai.consentAcceptedAt
  const saveKey = async () => {
    const k = key.trim()
    if (!/^sk-ant-[\w-]{20,}$/.test(k)) return toast.error(t('That does not look like an Anthropic API key'), t('Keys start with “sk-ant-”.'))
    await saveSettings('ai', { anthropicApiKey: k })
    setKey('')
    toast.success(t('API key saved in this browser'))
  }
  const test = async () => {
    if (!ai.anthropicApiKey) return
    setTesting(true)
    try {
      const p = new AnthropicProvider(ai.anthropicApiKey, ai.anthropicModel)
      const out = await p.generateText('Reply with exactly: OK', await buildContext())
      toast.success(t('Connection works'), out.slice(0, 80))
    } catch (e) {
      toast.error(t('Connection failed'), e instanceof Error ? e.message : String(e))
    } finally {
      setTesting(false)
    }
  }
  return (
    <div className="max-w-[760px] space-y-10">
      <Card className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-sage" />
        <div className="text-[13.5px] text-ink-2">
          <p><b>{t('Cookflow works fully without AI.')}</b>{' '}{t('The built-in “Local studio engine” creates shotlists, filming orders, hooks, captions, styling notes and recipe drafts with rules and templates — offline, nothing leaves your device. It is labelled “Local engine · not AI” wherever it\'s used.')}</p>
          <p className="mt-2">{t('Optionally connect Claude with your own API key for free-form chat, smarter recipe drafts and photo transcription.')}</p>
        </div>
      </Card>
      <Section title={t('Provider')}>
        <div className="grid gap-3 md:grid-cols-2">
          {([['local', t('Local studio engine'), t('Offline · rule-based · free')], ['anthropic', 'Claude (Anthropic)', t('Your own API key · sends data to Anthropic')]] as const).map(([id, label, sub]) => (
            <button key={id} onClick={() => saveSettings('ai', { provider: id })} className={`rounded-2xl border p-4 text-left transition ${ai.provider === id ? 'border-ink bg-white' : 'border-line hover:border-line-strong'}`}>
              <div className="flex items-center gap-2 text-[14.5px] font-medium">{label}{ai.provider === id && <Check className="size-4 text-sage" />}</div>
              <div className="mt-1 text-[12.5px] text-muted">{sub}</div>
            </button>
          ))}
        </div>
        {ai.provider === 'anthropic' && !active && <p className="mt-3 text-[12.5px] text-clay">{t('Until a key is saved and the data notice accepted, the local engine is used.')}</p>}
        {active && <Badge className="mt-3" tone="sage" icon={<PlugZap />}>{t('Claude active')}</Badge>}
      </Section>
      {ai.provider === 'anthropic' && (
        <>
          <Section title={t('API key')}>
            <div className="space-y-3 text-[13px]">
              {ai.anthropicApiKey ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-paper px-3 py-2.5">
                  <KeyRound className="size-4 text-muted" /><span className="font-mono text-[12.5px]">sk-ant-…{ai.anthropicApiKey.slice(-4)}</span>
                  <Button size="sm" className="ml-auto" icon={<PlugZap />} onClick={test} loading={testing} disabled={!ai.consentAcceptedAt}>{t('Test connection')}</Button>
                  <Button size="sm" variant="ghost" icon={<Trash2 />} onClick={async () => { if (await confirmDialog({ title: t('Remove API key from this browser?'), confirmLabel: t('Remove'), tone: 'danger' })) await saveSettings('ai', { anthropicApiKey: undefined }) }}>{t('Remove')}</Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <div className="relative flex-1"><Input type={show ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-…" aria-label={t('Anthropic API key')} /><button className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted" onClick={() => setShow(!show)} aria-label={show ? t('Hide key') : t('Show key')}>{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div>
                  <Button variant="primary" onClick={saveKey} disabled={!key.trim()}>{t('Save key')}</Button>
                </div>
              )}
              <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-muted">
                <li>{t('Stored only in this browser\'s local database. It is never part of the app build, never put in a URL and never included in backups.')}</li>
                <li>{t('Anyone with access to this browser profile could read it. Use a key with a monthly spend limit and remove it on shared computers.')}</li>
                <li>{t('Get a key at console.anthropic.com → API keys. Usage is billed to your Anthropic account.')}</li>
              </ul>
            </div>
          </Section>
          <Section title={t('Model & data')}>
            <div className="space-y-4">
              <Field label={t('Model')}><Select value={ai.anthropicModel} onChange={(e) => saveSettings('ai', { anthropicModel: e.target.value })} options={ANTHROPIC_MODELS.map((m) => ({ value: m.id, label: m.label }))} /></Field>
              <Switch checked={ai.allowImages} onChange={(v) => saveSettings('ai', { allowImages: v })} label={t('Allow sending photos')} description={t('Needed for photo-to-recipe transcription and image attachments in chat. Off by default; images are only sent when you attach them yourself.')} />
              <Card className="!bg-paper">
                <div className="eyebrow mb-2">{t('What is sent when you use Claude')}</div>
                <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-ink-2">
                  <li>{t('Your request and the relevant recipe or reel.')}</li>
                  <li>{t('A short profile summary: categories, style, equipment, favourite/avoided ingredients, recipe and reel titles, and your own recorded results (demo data is never sent).')}</li>
                  <li>{t('Photos only if allowed above and attached by you.')}</li>
                </ul>
                <p className="mt-2 text-[12px] text-muted">{t('Requests go directly from your browser to Anthropic\'s API. Cookflow has no server. Anthropic\'s commercial terms and privacy policy apply.')}</p>
                <Checkbox className="mt-3" checked={consent} onChange={async (v) => { setConsent(v); await saveSettings('ai', { consentAcceptedAt: v ? nowIso() : undefined }) }} label={t('I understand and agree that this data is sent to Anthropic when I use AI features.')} />
                {ai.consentAcceptedAt && <p className="mt-1 pl-6 font-meta text-[11px] text-muted">{t('Accepted {consentAcceptedAt}', { consentAcceptedAt: fmtDate(ai.consentAcceptedAt) })}</p>}
              </Card>
            </div>
          </Section>
        </>
      )}
    </div>
  )
}
