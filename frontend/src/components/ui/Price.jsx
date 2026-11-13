import { formatInr, cn } from '@/lib/utils'

export function Price({ paise, compareAtPaise, className, size = 'md', showDiscount = false }) {
  const discountPct =
    compareAtPaise > paise ? Math.round(((compareAtPaise - paise) / compareAtPaise) * 100) : 0

  return (
    <div className={cn('flex flex-wrap items-baseline gap-2 tabular', className)}>
      <span
        className={cn(
          'font-bold text-forest',
          size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg',
        )}
      >
        {formatInr(paise)}
      </span>
      {compareAtPaise > paise ? (
        <span className="text-sm text-ink-muted line-through">{formatInr(compareAtPaise)}</span>
      ) : null}
      {showDiscount && discountPct > 0 ? (
        <span className="rounded bg-leaf/15 px-1.5 py-0.5 text-[11px] font-bold text-leaf">
          Save {discountPct}%
        </span>
      ) : null}
    </div>
  )
}
