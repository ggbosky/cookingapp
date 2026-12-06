import { cn } from '@/lib/utils'

/** A native emoji, drawn by the device’s own emoji font (Apple Color Emoji on iPhone, iPad and Mac). */
export function Emoji({ children, className, label }: { children: string; className?: string; label?: string }) {
  return (
    <span role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn('emoji inline-block leading-none', className)}>
      {children}
    </span>
  )
}
