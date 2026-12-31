import { cn } from '@/lib/utils'

export function Logo({ className, ...props }: React.ComponentProps<'img'>) {
  return (
    <img
      src='/images/favicon.svg'
      alt=''
      width={40}
      height={40}
      className={cn('size-10', className)}
      {...props}
    />
  )
}
