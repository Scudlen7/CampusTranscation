import type { LucideIcon } from 'lucide-react'

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon
  title: string
  description?: string
  children?: React.ReactNode
}) {
  return (
    <div className='grid justify-items-center gap-3 px-4 py-14 text-center sm:py-20'>
      <span className='mb-1 grid size-14 place-items-center rounded-full bg-secondary text-primary'>
        <Icon className='size-6' aria-hidden />
      </span>
      <p className='text-lg font-semibold'>{title}</p>
      {description && (
        <p className='max-w-sm text-sm leading-6 text-muted-foreground'>
          {description}
        </p>
      )}
      {children && (
        <div className='mt-2 flex flex-wrap justify-center gap-3'>
          {children}
        </div>
      )}
    </div>
  )
}
