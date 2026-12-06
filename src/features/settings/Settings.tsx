import { useSearchParams } from 'react-router'
import { Bot, Brush, Database, Info, SlidersHorizontal, User } from 'lucide-react'
import { PageContainer, PageHeader, Tabs } from '@/components/ui'
import { ProfileTab, PreferencesTab } from './ProfileTabs'
import { BrandTab } from './BrandTab'
import { AITab } from './AITab'
import { DataTab } from './DataTab'
import { AboutTab } from './AboutTab'
import { t } from '@/i18n'

const TABS = ['profile', 'preferences', 'brand', 'ai', 'data', 'about'] as const
type Tab = (typeof TABS)[number]

export default function Settings() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab') as Tab
  const tab: Tab = TABS.includes(raw) ? raw : 'profile'
  return (
    <PageContainer>
      <PageHeader eyebrow={t('System')} title={t('Settings')} description={t('Changes save automatically. Everything is stored in this browser only.')} />
      <Tabs className="mb-8" value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} tabs={[
        { value: 'profile', label: t('Profile'), icon: <User /> },
        { value: 'preferences', label: t('Preferences'), icon: <SlidersHorizontal /> },
        { value: 'brand', label: t('Brand kit'), icon: <Brush /> },
        { value: 'ai', label: t('AI'), icon: <Bot /> },
        { value: 'data', label: t('Data & privacy'), icon: <Database /> },
        { value: 'about', label: t('About'), icon: <Info /> },
      ]} />
      {tab === 'profile' && <ProfileTab />}
      {tab === 'preferences' && <PreferencesTab />}
      {tab === 'brand' && <BrandTab />}
      {tab === 'ai' && <AITab />}
      {tab === 'data' && <DataTab />}
      {tab === 'about' && <AboutTab />}
    </PageContainer>
  )
}

export function SaveState({ status }: { status: 'saved' | 'pending' | 'error' }) {
  return <span className="font-meta text-[11.5px] text-muted">{status === 'saved' ? t('All changes saved') : status === 'pending' ? t('Saving…') : t('Not saved')}</span>
}
