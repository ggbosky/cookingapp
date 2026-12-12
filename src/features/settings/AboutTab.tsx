import { Download, Keyboard, Lock, Monitor, WifiOff } from 'lucide-react'
import { Button, Card, Section } from '@/components/ui'
import { desktopVersion, isDesktopApp, useDesktopBuild } from '@/lib/desktop'
import { useUI } from '@/stores/ui'
import { DATA_SCHEMA_VERSION } from '@/data/schema'
import { t } from '@/i18n'

export function AboutTab() {
  const setShortcuts = useUI((s) => s.setShortcuts)
  const build = useDesktopBuild()
  return (
    <div className="max-w-[760px] space-y-10">
      <div>
        <div className="font-display text-[44px] leading-none">{t('Cookflow Studio')}</div>
        <p className="mt-2 text-[13px] text-muted">{t('Version {version} · data version v{DATA_SCHEMA_VERSION}', { version: desktopVersion ?? __APP_VERSION__, DATA_SCHEMA_VERSION: DATA_SCHEMA_VERSION })}{isDesktopApp ? ' · ' + t('Windows app') : ''}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Card><Lock className="mb-2 size-5 text-sage" /><div className="text-[14px] font-medium">{t('Private by design')}</div><p className="mt-1 text-[12.5px] text-muted">{isDesktopApp ? t('No account, no server, no tracking. Data stays on this computer unless you export it or turn on an AI provider.') : t('No account, no server, no tracking. Data stays in this browser unless you export it or turn on an AI provider.')}</p></Card>
        <Card><WifiOff className="mb-2 size-5 text-sage" /><div className="text-[14px] font-medium">{t('Works offline')}</div><p className="mt-1 text-[12.5px] text-muted">{isDesktopApp ? t('Everything runs on your computer without internet. Only AI requests need a connection.') : t('After the first visit the app is cached and runs without internet. Only AI requests need a connection.')}</p></Card>
        <Card><Monitor className="mb-2 size-5 text-sage" /><div className="text-[14px] font-medium">{isDesktopApp ? t('Desktop app') : t('Install it')}</div><p className="mt-1 text-[12.5px] text-muted">{isDesktopApp ? t('Data is stored in your Windows profile and is separate from the browser version. Move it with Settings → Data → Backup and Restore.') : t('Download the Windows app below, or in Chrome or Edge use “Install app” in the address bar.')}</p></Card>
      </div>
      {build && (
        <Section title={t('Desktop app for Windows')} description={t('The whole studio as a standalone PC app — its own window, works offline, data stays on your computer.')}>
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <a href={build.url} download={build.file} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-[13.5px] font-semibold text-paper transition hover:bg-ink/90 [&_svg]:size-4">
                <Download />{t('Download for Windows (ZIP)')}
              </a>
              <span className="font-meta text-[12px] text-muted">{t('Version {version} · Windows 10/11, 64-bit', { version: build.version })}{build.size ? ` · ${Math.round(build.size / 1024 / 1024)} MB` : ''}</span>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-[13px] text-ink-2">
              <li>{t('Extract the ZIP (right-click → Extract all), e.g. into Documents.')}</li>
              <li>{t('Open the folder and run CookflowStudio.exe. You can pin it to the taskbar.')}</li>
              <li>{t('If Windows shows “Windows protected your PC”, click More info → Run anyway. The app is not code-signed.')}</li>
            </ol>
            <p className="rounded-xl bg-paper-2 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink-2">{t('The desktop app keeps its own data, separate from this browser. To take your work with you, export a backup in Settings → Data here and restore it in the app.')}</p>
          </Card>
        </Section>
      )}
      <Section title={t('Help')}>
        <div className="flex flex-wrap gap-2">
          <Button icon={<Keyboard />} onClick={() => setShortcuts(true)}>{t('Keyboard shortcuts')}</Button>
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
