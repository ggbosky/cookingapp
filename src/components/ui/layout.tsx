import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'

export function PageHeader({ eyebrow, title, description, actions, className, children }: { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <header className={cn('mb-7 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="display text-[34px] text-ink sm:text-[40px] md:text-[46px]">{title}</h1>
        {description && <p className="mt-2 max-w-[640px] text-[14px] leading-relaxed text-muted">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 xl:shrink-0 xl:justify-end">{actions}</div>}
    </header>
  )
}

export function Section({ title, eyebrow, actions, children, className, description }: { title?: ReactNode; eyebrow?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; description?: ReactNode }) {
  return (
    <section className={cn('min-w-0', className)}>
      {(title || actions || eyebrow) && (
        <div className="mb-3.5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
            {title && <h2 className="font-meta text-[15px] font-bold tracking-[-0.01em] text-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-[12.5px] text-muted">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function Card({ children, className, interactive, padded = true, onClick }: { children: ReactNode; className?: string; interactive?: boolean; padded?: boolean; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className={cn('surface min-w-0', padded && 'p-5', interactive && 'cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-lift)]', className)}
    >
      {children}
    </div>
  )
}

export function EmptyState({ icon, title, description, action, className, compact }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode; className?: string; compact?: boolean }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-[16px] border border-dashed border-line-strong bg-white/50 text-center', compact ? 'px-6 py-8' : 'px-8 py-14', className)}>
      {icon && <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-paper-2 text-muted [&>svg]:size-5">{icon}</div>}
      <h3 className="display text-[22px] text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-[420px] text-[13px] leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

export function Stat({ label, value, sub, tone, badge, className }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: 'up' | 'down' | 'neutral'; badge?: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex items-center gap-2">
        <span className="eyebrow">{label}</span>
        {badge}
      </div>
      <div className="num mt-1.5 font-display text-[34px] leading-none font-medium tracking-tight text-ink">{value}</div>
      {sub && <div className={cn('mt-1.5 font-meta text-[12px]', tone === 'up' ? 'text-sage-dark' : tone === 'down' ? 'text-rose' : 'text-muted')}>{sub}</div>}
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, tabs, className }: { value: T; onChange: (v: T) => void; tabs: Array<{ value: T; label: ReactNode; count?: number; icon?: ReactNode }>; className?: string }) {
  return (
    <div className={cn('scrollbar-none flex gap-1 overflow-x-auto border-b border-line', className)} role="tablist">
      {tabs.map((tt) => {
        const active = tt.value === value
        return (
          <button
            key={tt.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tt.value)}
            className={cn('relative inline-flex h-10 shrink-0 items-center gap-2 px-3 [&>svg]:size-[15px] font-meta text-[13px] font-semibold transition-colors', active ? 'text-ink' : 'text-muted hover:text-ink-2')}
          >
            {tt.icon}
            {tt.label}
            {tt.count != null && <span className={cn('num rounded-full px-1.5 text-[10.5px]', active ? 'bg-ink text-paper' : 'bg-paper-2 text-muted')}>{tt.count}</span>}
            {active && <motion.span layoutId={`tabs-underline-${tabs.map((x) => x.value).join('')}`} className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-ink" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          </button>
        )
      })}
    </div>
  )
}

export function KeyValue({ items, className }: { items: Array<[ReactNode, ReactNode]>; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5', className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="font-meta text-[12px] text-muted">{k}</dt>
          <dd className="text-right text-[13px] text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function PageContainer({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return <div className={cn('mx-auto w-full px-5 pt-7 pb-20 md:px-9 md:pt-9', wide ? 'max-w-[1500px]' : 'max-w-[1240px]', className)}>{children}</div>
}
