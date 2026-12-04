import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

type Variant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger' | 'subtle'
type Size = 'xs' | 'sm' | 'md' | 'lg'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-ink text-paper hover:bg-ink-2 shadow-[0_1px_0_rgba(255,255,255,0.08)_inset]',
  accent: 'bg-sage text-white hover:bg-sage-dark',
  secondary: 'bg-white text-ink border border-line hover:border-line-strong hover:bg-paper',
  ghost: 'text-ink-2 hover:bg-paper-2 hover:text-ink',
  subtle: 'bg-paper-2 text-ink hover:bg-paper-3',
  danger: 'bg-white text-rose border border-rose/30 hover:bg-rose-light',
}
const SIZES: Record<Size, string> = {
  xs: 'h-7 px-2.5 text-[12px] gap-1.5 rounded-[8px] [&>svg]:size-[13px]',
  sm: 'h-8 px-3 text-[12.5px] gap-1.5 rounded-[9px] [&>svg]:size-[14px]',
  md: 'h-9 px-3.5 text-[13px] gap-2 rounded-[10px] [&>svg]:size-[15px]',
  lg: 'h-11 px-5 text-[14px] gap-2 rounded-[12px] [&>svg]:size-[17px]',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: ReactNode
  iconRight?: ReactNode
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'secondary', size = 'md', icon, iconRight, loading, className, children, disabled, type = 'button', ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 select-none items-center [&>svg]:shrink-0 justify-center whitespace-nowrap font-meta font-semibold tracking-[-0.005em] transition-all duration-150 ease-out active:translate-y-px disabled:opacity-45 disabled:active:translate-y-0',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-[15px] animate-spin" /> : icon}
      {children}
      {iconRight}
    </button>
  )
})

export const IconButton = forwardRef<HTMLButtonElement, Omit<ButtonProps, 'icon' | 'children'> & { label: string; children: ReactNode }>(function IconButton({ label, children, size = 'md', variant = 'ghost', className, ...rest }, ref) {
  const dim = size === 'xs' ? 'size-7' : size === 'sm' ? 'size-8' : size === 'lg' ? 'size-11' : 'size-9'
  return (
    <Button ref={ref} aria-label={label} title={label} variant={variant} size={size} className={cn(dim, '!px-0', className)} {...rest}>
      {children}
    </Button>
  )
})

type Tone = 'neutral' | 'sage' | 'clay' | 'honey' | 'rose' | 'sky' | 'ink' | 'outline'
const TONES: Record<Tone, string> = {
  neutral: 'bg-paper-2 text-ink-2',
  sage: 'bg-sage-light text-sage-dark',
  clay: 'bg-clay-light text-clay',
  honey: 'bg-honey-light text-honey',
  rose: 'bg-rose-light text-rose',
  sky: 'bg-sky-light text-sky',
  ink: 'bg-ink text-paper',
  outline: 'border border-line text-muted',
}

export function Badge({ tone = 'neutral', children, className, icon, title }: { tone?: Tone; children: ReactNode; className?: string; icon?: ReactNode; title?: string }) {
  return (
    <span title={title} className={cn('inline-flex h-[22px] shrink-0 items-center gap-1 [&>svg]:size-3 rounded-full px-2 font-meta text-[11px] font-semibold whitespace-nowrap', TONES[tone], className)}>
      {icon}
      {children}
    </span>
  )
}

export function Dot({ className }: { className?: string }) {
  return <span className={cn('inline-block size-1.5 rounded-full bg-current', className)} />
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <kbd className={cn('inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border border-line bg-white px-1 font-meta text-[10.5px] font-semibold text-muted shadow-[0_1px_0_var(--color-line)]', className)}>{children}</kbd>
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-4 animate-spin text-muted', className)} />
}

export function Progress({ value, className, tone = 'sage', height = 6 }: { value: number; className?: string; tone?: 'sage' | 'ink' | 'clay' | 'honey'; height?: number }) {
  const color = { sage: 'bg-sage', ink: 'bg-ink', clay: 'bg-clay', honey: 'bg-honey' }[tone]
  return (
    <div className={cn('w-full overflow-hidden rounded-full bg-paper-2', className)} style={{ height }} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className={cn('h-full rounded-full', color)} initial={false} animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} transition={{ type: 'spring', stiffness: 120, damping: 22 }} />
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-paper-2', className)} />
}

export function Divider({ className, vertical }: { className?: string; vertical?: boolean }) {
  return <div className={cn(vertical ? 'w-px self-stretch bg-line' : 'h-px w-full bg-line', className)} />
}

export function Avatar({ name, src, size = 32, className }: { name: string; src?: string; size?: number; className?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || 'C'
  return src ? (
    <img src={src} alt={name} className={cn('shrink-0 rounded-full object-cover', className)} style={{ width: size, height: size }} />
  ) : (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-sage-light font-display font-semibold text-sage-dark', className)} style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initials}
    </span>
  )
}
