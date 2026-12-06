import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Film, ImageIcon, Music, Upload } from 'lucide-react'
import type { MediaAsset } from '@/data/schema'
import { useRow } from '@/data/store'
import { resolveUrl } from '@/data/storage/files'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'

/** Resolves an asset (or asset id) to a displayable URL. */

export function useAssetUrl(asset: MediaAsset | string | undefined | null): string | undefined {
  const row = useRow('media', typeof asset === 'string' ? asset : undefined)
  const a = typeof asset === 'string' ? row ?? undefined : asset ?? undefined
  const [url, setUrl] = useState<string>()
  const key = a ? `${a.storage.type}:${a.storage.ref}` : ''
  useEffect(() => {
    let alive = true
    if (!a) {
      setUrl(undefined)
      return
    }
    resolveUrl(a.storage).then((u) => alive && setUrl(u))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return url
}

const PLACEHOLDER_TONES = ['#E5E9DF', '#F3E6DF', '#F4ECDC', '#E3EAEE', '#EFEBE3']

export function Placeholder({ label, className, icon }: { label?: string; className?: string; icon?: ReactNode }) {
  const tone = PLACEHOLDER_TONES[(label ?? '').length % PLACEHOLDER_TONES.length]
  return (
    <div className={cn('grain flex h-full w-full items-center justify-center overflow-hidden', className)} style={{ backgroundColor: tone }} aria-hidden>
      {icon ?? (label ? <span className="display px-3 text-center text-[clamp(18px,3vw,34px)] text-ink/30">{label.split(' ').slice(0, 3).join(' ')}</span> : <ImageIcon className="size-6 text-ink/20" />)}
    </div>
  )
}

/** Image of an asset (uses the small thumbnail for videos/unloaded images). */

export function AssetImage({ assetId, asset, className, alt, label, preferThumb, imgClassName }: { assetId?: string; asset?: MediaAsset; className?: string; alt?: string; label?: string; preferThumb?: boolean; imgClassName?: string }) {
  const row = useRow('media', assetId)
  const a = asset ?? (row || undefined)
  const needUrl = a && a.kind === 'image' && (!preferThumb || !a.thumbnail)
  const url = useAssetUrl(needUrl ? a : undefined)
  const [loaded, setLoaded] = useState(false)
  const src = a?.kind === 'image' ? (preferThumb ? a.thumbnail ?? url : url ?? a.thumbnail) : a?.thumbnail
  if (!a || !src) return <div className={cn('overflow-hidden', className)}><Placeholder label={label} icon={a?.kind === 'video' ? <Film className="size-6 text-ink/25" /> : a?.kind === 'audio' ? <Music className="size-6 text-ink/25" /> : undefined} /></div>
  return (
    <div className={cn('relative overflow-hidden bg-paper-2', className)}>
      <img src={src} alt={alt ?? a.name} loading="lazy" decoding="async" onLoad={() => setLoaded(true)} className={cn('h-full w-full object-cover transition-opacity duration-500', loaded ? 'opacity-100' : 'opacity-0', imgClassName)} />
    </div>
  )
}

export function FileDrop({ onFiles, accept, multiple = true, children, className, disabled }: { onFiles: (files: File[]) => void; accept?: string; multiple?: boolean; children?: ReactNode; className?: string; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        if (!disabled && e.dataTransfer.files.length) onFiles(Array.from(e.dataTransfer.files))
      }}
      onClick={() => !disabled && input.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
      className={cn('flex cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed px-6 py-8 text-center transition-colors', over ? 'border-sage bg-sage-light/60' : 'border-line-strong bg-white/60 hover:border-sage/60 hover:bg-white', disabled && 'pointer-events-none opacity-50', className)}
    >
      <input
        ref={input}
        type="file"
        className="hidden"
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          if (e.target.files?.length) onFiles(Array.from(e.target.files))
          e.target.value = ''
        }}
      />
      {children ?? (
        <>
          <Upload className="mb-2 size-5 text-muted" />
          <div className="text-[13.5px] font-semibold">{t('Drop files or click to upload')}</div>
          <div className="mt-1 font-meta text-[12px] text-muted">{t('Photos, MP4, MOV, WebM — stored privately on this device')}</div>
        </>
      )}
    </div>
  )
}
