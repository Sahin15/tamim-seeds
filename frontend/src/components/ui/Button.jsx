import { cn } from '@/lib/utils'

const variants = {
  primary: 'bg-gold text-forest hover:bg-gold-hover font-bold',
  secondary: 'border-2 border-white text-white hover:bg-white hover:text-forest font-semibold',
  forest: 'bg-forest text-white hover:bg-forest-dark font-semibold',
  outline: 'border border-forest text-forest hover:bg-forest hover:text-white font-semibold',
  ghost: 'text-forest hover:bg-line/70 font-semibold',
}

const sizes = {
  sm: 'min-h-9 px-3 text-sm',
  md: 'min-h-11 px-5 text-base',
  lg: 'min-h-12 px-6 text-base',
}

export function Button({
  as: Comp = 'button',
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}) {
  return (
    <Comp
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </Comp>
  )
}
