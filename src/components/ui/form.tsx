import { createContext, forwardRef, useContext, useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Search, X } from 'lucide-react'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'

/** Lets the first control inside a <Field> pick up the label's id automatically. */

const FieldCtx = createContext<{ id: string; owner: { current: string | null } } | null>(null)
function useFieldId(explicit?: string) {
  const ctx = useContext(FieldCtx)
  const token = useId()
  if (explicit || !ctx) return explicit
  if (ctx.owner.current === null) ctx.owner.current = token
  return ctx.owner.current === token ? ctx.id : undefined
}

export function Field({ label, hint, error, children, className, required, htmlFor, aside }: { label?: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; className?: string; required?: boolean; htmlFor?: string; aside?: ReactNode }) {
  const auto = useId()
  const owner = useRef<string | null>(null)
  const id = htmlFor ?? auto
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      {(label || aside) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label htmlFor={id} className="font-meta text-[12px] font-semibold text-ink-2">
              {label}
              {required && <span className="ml-0.5 text-clay">*</span>}
            </label>
          )}
          {aside}
        </div>
      )}
      <FieldCtx.Provider value={{ id, owner }}>{children}</FieldCtx.Provider>
      {error ? <p className="font-meta text-[11.5px] font-medium text-rose" role="alert">{error}</p> : hint ? <p className="font-meta text-[11.5px] text-muted">{hint}</p> : null}
    </div>
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean; leading?: ReactNode; trailing?: ReactNode }>(function Input({ className, invalid, leading, trailing, id, ...rest }, ref) {
  rest = { ...rest, id: useFieldId(id) } as typeof rest
  if (leading || trailing) {
    return (
      <div className={cn('relative flex items-center', className)}>
        {leading && <span className="pointer-events-none absolute left-3 text-muted">{leading}</span>}
        <input ref={ref} className={cn('input-base', leading && 'pl-9', trailing && 'pr-10', invalid && 'border-rose focus:border-rose focus:ring-rose-light')} aria-invalid={invalid || undefined} {...rest} />
        {trailing && <span className="absolute right-2.5 text-muted">{trailing}</span>}
      </div>
    )
  }
  return <input ref={ref} className={cn('input-base', invalid && 'border-rose focus:border-rose focus:ring-rose-light', className)} aria-invalid={invalid || undefined} {...rest} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(function Textarea({ className, invalid, rows = 4, id, ...rest }, ref) {
  rest = { ...rest, id: useFieldId(id) } as typeof rest
  return <textarea ref={ref} rows={rows} className={cn('input-base resize-y leading-relaxed', invalid && 'border-rose', className)} aria-invalid={invalid || undefined} {...rest} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { options: Array<{ value: string; label: string } | string>; placeholder?: string }>(function Select({ className, options, placeholder, id, ...rest }, ref) {
  rest = { ...rest, id: useFieldId(id) } as typeof rest
  return (
    <select ref={ref} className={cn('input-base cursor-pointer appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23827F75%27 stroke-width=%272%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E")] bg-[length:12px] bg-[right_12px_center] bg-no-repeat pr-8', className)} {...rest}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  )
})

export function Checkbox({ checked, onChange, label, className, disabled, size = 18 }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; className?: string; disabled?: boolean; size?: number }) {
  const id = useId()
  return (
    <label htmlFor={id} className={cn('inline-flex cursor-pointer items-center gap-2.5 select-none', disabled && 'cursor-not-allowed opacity-50', className)}>
      <span className="relative inline-flex shrink-0">
        <input id={id} type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className={cn('flex items-center justify-center rounded-[6px] border transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-sage', checked ? 'border-sage bg-sage' : 'border-line-strong bg-white')} style={{ width: size, height: size }}>
          <motion.svg viewBox="0 0 16 16" className="size-[70%] text-white" initial={false} animate={{ opacity: checked ? 1 : 0, scale: checked ? 1 : 0.6 }} transition={{ duration: 0.15 }}>
            <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </motion.svg>
        </span>
      </span>
      {label && <span className="text-[13.5px] text-ink">{label}</span>}
    </label>
  )
}

export function Switch({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; description?: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className="group flex w-full items-start justify-between gap-4 text-left disabled:opacity-50">
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="block text-[13.5px] font-medium text-ink">{label}</span>}
          {description && <span className="mt-0.5 block font-meta text-[12px] text-muted">{description}</span>}
        </span>
      )}
      <span className={cn('relative mt-0.5 inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full transition-colors duration-200', checked ? 'bg-sage' : 'bg-line-strong')}>
        <motion.span className="absolute size-[18px] rounded-full bg-white shadow-sm" initial={false} animate={{ x: checked ? 18 : 2 }} transition={{ type: 'spring', stiffness: 500, damping: 32 }} />
      </span>
    </button>
  )
}

export function Slider({ value, onChange, min = 0, max = 100, step = 1, className, label, format }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; className?: string; label?: ReactNode; format?: (v: number) => string }) {
  const pctVal = ((value - min) / (max - min)) * 100
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <div className="flex justify-between font-meta text-[12px]">
          <span className="font-semibold text-ink-2">{label}</span>
          <span className="num text-muted">{format ? format(value) : value}</span>
        </div>
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-paper-3 accent-sage [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-sage [&::-webkit-slider-thumb]:shadow"
        style={{ background: `linear-gradient(to right, var(--color-sage) ${pctVal}%, var(--color-paper-3) ${pctVal}%)` }}
      />
    </div>
  )
}

export function NumberInput({ value, onChange, min, max, step = 1, className, suffix, invalid, placeholder, id }: { value: number | null | undefined; onChange: (v: number | null) => void; min?: number; max?: number; step?: number; className?: string; suffix?: string; invalid?: boolean; placeholder?: string; id?: string }) {
  const fieldId = useFieldId(id)
  return (
    <div className={cn('relative', className)}>
      <input
        id={fieldId}
        type="number"
        inputMode="decimal"
        className={cn('input-base num', suffix && 'pr-12', invalid && 'border-rose')}
        value={value ?? ''}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        onChange={(e) => {
          const v = e.target.value
          onChange(v === '' ? null : Number(v))
        }}
      />
      {suffix && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-meta text-[12px] text-muted">{suffix}</span>}
    </div>
  )
}

export function SearchInput({ value, onChange, placeholder = t('Search…'), className, autoFocus }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string; autoFocus?: boolean }) {
  return (
    <div className={cn('relative flex items-center', className)}>
      <Search className="pointer-events-none absolute left-3 size-4 text-muted" />
      <input autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="input-base h-9 pr-8 pl-9" aria-label={placeholder} />
      {value && (
        <button type="button" onClick={() => onChange('')} className="absolute right-2 rounded p-1 text-muted hover:text-ink" aria-label={t('Clear search')}>
          <X className="size-3.5" />
        </button>
      )}
    </div>
  )
}

export function Segmented<T extends string>({ value, onChange, options, size = 'md', className }: { value: T; onChange: (v: T) => void; options: Array<{ value: T; label: ReactNode; icon?: ReactNode }>; size?: 'sm' | 'md'; className?: string }) {
  const id = useId()
  return (
    <div className={cn('inline-flex rounded-[11px] border border-line bg-paper-2/60 p-0.5', className)} role="tablist">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn('relative inline-flex items-center gap-1.5 rounded-[9px] font-meta font-semibold transition-colors', size === 'sm' ? 'h-7 px-2.5 text-[11.5px]' : 'h-8 px-3 text-[12.5px]', active ? 'text-ink' : 'text-muted hover:text-ink-2')}
          >
            {active && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-[9px] bg-white shadow-[var(--shadow-soft)]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <span className="relative inline-flex items-center gap-1.5">
              {o.icon}
              {o.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function ChipInput({ value, onChange, placeholder = t('Add and press Enter'), suggestions = [], className }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; suggestions?: string[]; className?: string }) {
  const [draft, setDraft] = useState('')
  const add = (raw: string) => {
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean)
    if (!parts.length) return
    onChange(Array.from(new Set([...value, ...parts])))
    setDraft('')
  }
  const open = suggestions.filter((s) => !value.includes(s) && (!draft || s.toLowerCase().includes(draft.toLowerCase()))).slice(0, 8)
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="input-base flex min-h-9 flex-wrap items-center gap-1.5 !py-1.5">
        {value.map((v) => (
          <span key={v} className="inline-flex h-6 items-center gap-1 rounded-full bg-paper-2 pr-1 pl-2.5 font-meta text-[12px] font-medium text-ink-2">
            {v}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== v))} className="rounded-full p-0.5 text-muted hover:bg-paper-3 hover:text-ink" aria-label={t('Remove {item}', { item: v })}>
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              add(draft)
            } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1))
          }}
          onBlur={() => draft && add(draft)}
          placeholder={value.length ? '' : placeholder}
          className="min-w-[120px] flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-faint"
        />
      </div>
      {open.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {open.map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="h-6 rounded-full border border-dashed border-line-strong px-2.5 font-meta text-[11.5px] text-muted transition-colors hover:border-sage hover:text-sage-dark">
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function ToggleChips<T extends string>({ value, onChange, options, className, single }: { value: T[]; onChange: (v: T[]) => void; options: Array<{ value: T; label: string }>; className?: string; single?: boolean }) {
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      {options.map((o) => {
        const on = value.includes(o.value)
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(single ? [o.value] : on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            className={cn('h-8 rounded-full border px-3 font-meta text-[12px] font-semibold transition-all', on ? 'border-ink bg-ink text-paper' : 'border-line bg-white text-ink-2 hover:border-line-strong')}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
