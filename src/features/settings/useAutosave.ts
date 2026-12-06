import { useEffect, useRef, useState } from 'react'
import { saveSettings, useSettings } from '@/data/store'
import type { SettingsKey } from '@/data/defaults'
import { toast } from '@/stores/ui'
import { t } from '@/i18n'

/** Local draft of a settings record, written to storage 500 ms after the last change. */

export function useAutosaveSettings<K extends SettingsKey>(key: K) {
  const saved = useSettings(key)
  type V = typeof saved
  const [draft, setDraft] = useState<V>(saved)
  const [status, setStatus] = useState<'saved' | 'pending' | 'error'>('saved')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pending = useRef<Partial<V>>({})
  useEffect(() => {
    if (status === 'saved') setDraft(saved)
  }, [saved])
  const flush = async () => {
    const p = pending.current
    pending.current = {}
    if (!Object.keys(p).length) return
    try {
      await saveSettings(key, p as never)
      setStatus('saved')
    } catch (e) {
      setStatus('error')
      toast.error(t('Could not save settings'), e instanceof Error ? e.message : undefined)
    }
  }
  useEffect(() => () => { clearTimeout(timer.current); void flush() }, [])
  const patch = (p: Partial<V>) => {
    setDraft((d) => ({ ...d, ...p }))
    pending.current = { ...pending.current, ...p }
    setStatus('pending')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 500)
  }
  return { value: draft, patch, status }
}
