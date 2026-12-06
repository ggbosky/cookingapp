import { ExternalLink, Keyboard, Lock, Monitor, WifiOff } from 'lucide-react'
import { Button, Card, Section } from '@/components/ui'
import { useUI } from '@/stores/ui'
import { staticUrl } from '@/data/storage/files'
import { DATA_SCHEMA_VERSION } from '@/data/schema'
import { t } from '@/i18n'

export function AboutTab() {
  const setShortcuts = useUI((s) => s.setShortcuts)
  return (
    <div className="max-w-[760px] space-y-10">
      <div>
        <div className="font-display text-[44px] leading-none">{t('Cookflow Studio')}</div>
        <p className="mt-2 text-[13px] text-muted">{t('Version 1.0.0 · data version v{DATA_SCHEMA_VERSION}', { DATA_SCHEMA_VERSION: DATA_SCHEMA_VERSION })}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Card><Lock className="mb-2 size-5 text-sage" /><div className="text-[14px] font-medium">{t('Private by design')}</div><p className="mt-1 text-[12.5px] text-muted">{t('No account, no server, no tracking. Data stays in this browser unless you export it or turn on an AI provider.')}</p></Card>
        <Card><WifiOff className="mb-2 size-5 text-sage" /><div className="text-[14px] font-medium">{t('Works offline')}</div><p className="mt-1 text-[12.5px] text-muted">{t('After the first visit the app is cached and runs without internet. Only AI requests need a connection.')}</p></Card>
        <Card><Monitor className="mb-2 size-5 text-sage" /><div className="text-[14px] font-medium">{t('Install it')}</div><p className="mt-1 text-[12.5px] text-muted">{t('In Chrome or Edge use “Install app” in the address bar for a desktop window. A native desktop build is planned.')}</p></Card>
      </div>
      <Section title={t('Help')}>
        <div className="flex flex-wrap gap-2">
          <Button icon={<Keyboard />} onClick={() => setShortcuts(true)}>{t('Keyboard shortcuts')}</Button>
          <a href={staticUrl('demo/CREDITS.md')} target="_blank" rel="noreferrer"><Button icon={<ExternalLink />}>{t('Demo photo credits')}</Button></a>
        </div>
      </Section>
      <Section title={t('What Cookflow does not do')}>
        <ul className="list-disc space-y-1 pl-5 text-[13px] text-ink-2">
          <li>{t('It does not connect to Instagram or post for you. Analytics are numbers you enter from Instagram Insights.')}</li>
          <li>{t('The local engine is rule-based, not AI. It never claims to have analysed your videos.')}</li>
          <li>{t('Generated recipes are drafts: test-cook them and verify times, temperatures and food safety.')}</li>
        </ul>
      </Section>
    </div>
  )
}
