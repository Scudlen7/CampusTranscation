import { cn } from '@/lib/utils'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'

type HeaderProps = React.ComponentProps<'header'> & { fixed?: boolean }

export function Header({ className, fixed, children, ...props }: HeaderProps) {
  return (
    <header
      className={cn(
        'z-30 flex h-16 items-center gap-4 border-b bg-card px-4 sm:px-7',
        fixed && 'sticky top-0',
        className
      )}
      {...props}
    >
      <SidebarTrigger variant='outline' />
      <Separator orientation='vertical' className='max-h-6' />
      {children}
    </header>
  )
}
