import { cn } from '@/lib/utils'

type StatusProps<T extends string> = {
  options: readonly T[]
  labels: Record<T, string>
  status?: T
  onChange: (status?: T) => void
}

export function StatusFilter<T extends string>({
  options,
  labels,
  status,
  onChange,
}: StatusProps<T>) {
  return (
    <div
      role='group'
      aria-label='按状态筛选'
      className='mb-5 flex flex-wrap gap-1 sm:gap-2'
    >
      {[undefined, ...options].map((value) => (
        <button
          type='button'
          key={value ?? 'all'}
          aria-pressed={value === status}
          onClick={() => onChange(value)}
          className={cn(
            'min-h-10 rounded-full px-2.5 text-sm font-medium sm:px-5',
            value === status
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          )}
        >
          {value ? labels[value] : '全部'}
        </button>
      ))}
    </div>
  )
}
