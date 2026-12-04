import { Field, Segmented, Select } from '@/components/ui'
import { HOOK_TYPES, PLATFORMS, VISUAL_STYLES, type ReelSettings } from '@/data/schema'
import { labelize } from '@/lib/utils'

export function ReelSettingsForm({ value, onChange, compact }: { value: ReelSettings; onChange: (v: ReelSettings) => void; compact?: boolean }) {
  const set = <K extends keyof ReelSettings>(k: K, v: ReelSettings[K]) => onChange({ ...value, [k]: v })
  return (
    <div className={compact ? 'grid gap-3' : 'grid gap-4 md:grid-cols-2'}>
      <Field label="Platform"><Select value={value.platform} onChange={(e) => set('platform', e.target.value as ReelSettings['platform'])} options={PLATFORMS.filter((p) => p !== 'web').map((p) => ({ value: p, label: labelize(p) }))} /></Field>
      <Field label="Target length"><Select value={String(value.targetLengthSec)} onChange={(e) => set('targetLengthSec', Number(e.target.value))} options={['10', '15', '20', '25', '30', '35', '45', '60', '90'].map((v) => ({ value: v, label: `${v} seconds` }))} /></Field>
      <Field label="Video type"><Select value={value.videoType} onChange={(e) => set('videoType', e.target.value as ReelSettings['videoType'])} options={['tutorial', 'asmr', 'pov', 'storytime', 'quick-tip', 'hands-only', 'before-after'].map((v) => ({ value: v, label: labelize(v) }))} /></Field>
      <Field label="Editing style"><Select value={value.editStyle} onChange={(e) => set('editStyle', e.target.value as ReelSettings['editStyle'])} options={['fast-cuts', 'smooth', 'asmr-slow', 'jump-cuts'].map((v) => ({ value: v, label: labelize(v) }))} /></Field>
      <Field label="Hook style"><Select value={value.hookStyle} onChange={(e) => set('hookStyle', e.target.value as ReelSettings['hookStyle'])} options={HOOK_TYPES.map((v) => ({ value: v, label: labelize(v) }))} /></Field>
      <Field label="Visual style"><Select value={value.visualStyle} onChange={(e) => set('visualStyle', e.target.value as ReelSettings['visualStyle'])} options={VISUAL_STYLES.map((v) => ({ value: v, label: labelize(v) }))} /></Field>
      <Field label="Pace"><Segmented value={value.pace} onChange={(v) => set('pace', v)} options={['slow', 'medium', 'fast'].map((v) => ({ value: v as ReelSettings['pace'], label: labelize(v) }))} /></Field>
      <Field label="Format"><Segmented value={value.orientation} onChange={(v) => set('orientation', v)} options={['9:16', '4:5', '1:1'].map((v) => ({ value: v as ReelSettings['orientation'], label: v }))} /></Field>
    </div>
  )
}
