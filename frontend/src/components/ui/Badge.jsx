import { cn } from '@/lib/utils'

const styles = {
  bestseller: 'bg-gold text-forest',
  popular: 'bg-leaf text-white',
  new: 'bg-leaf-bright text-white',
  featured: 'bg-leaf text-white',
  stock: 'bg-leaf/15 text-leaf',
  out: 'bg-line text-ink-muted',
}

export function Badge({ tone = 'popular', children, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide',
        styles[tone] || styles.popular,
        className,
      )}
    >
      {children}
    </span>
  )
}
